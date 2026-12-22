"use client";

import { useSyncExternalStore } from "react";
import type { StoreModule } from "@/lib/api/store";
import type { CartLine, ChosenOption } from "@/lib/api/store-types";

/** One line as shown in the cart. The price and stock are only a reminder; the quote prices it again before paying. */
export interface CartItem extends CartLine {
  title: string;
  options: ChosenOption[];
  price: number;
  mrp: number | null;
  photoUrl: string | null;
}
/** One shop per cart, like the app. */
export interface Cart {
  shop: { id: string; name: string };
  items: CartItem[];
}

/** The backend's most lines per order and quantity per line are checked again at the quote. */
export const MAX_LINES = 50;
export const MAX_QUANTITY = 100;

/** A local shop's cart and a grocery store's are kept apart, so filling one never empties the other. */
function cartStore(key: string, event: string) {
  let cached: { raw: string | null; cart: Cart | null } = { raw: null, cart: null };

  function read(): Cart | null {
    if (typeof window === "undefined") return null;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      return null;
    }
    if (raw === cached.raw) return cached.cart;
    let cart: Cart | null = null;
    try {
      const parsed = raw ? (JSON.parse(raw) as Cart) : null;
      cart = parsed && parsed.shop?.id && Array.isArray(parsed.items) && parsed.items.length ? parsed : null;
    } catch {
      cart = null;
    }
    cached = { raw, cart };
    return cart;
  }

  function write(cart: Cart | null) {
    try {
      if (cart && cart.items.length) window.localStorage.setItem(key, JSON.stringify(cart));
      else window.localStorage.removeItem(key);
    } catch {
      // Private windows can refuse storage; the cart then lasts for this page only.
    }
    window.dispatchEvent(new Event(event));
  }

  function subscribe(onChange: () => void) {
    const onStorage = (e: StorageEvent) => e.key === key && onChange();
    window.addEventListener(event, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(event, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }

  return {
    read,
    subscribe,
    /** Adds to the cart; false when the cart holds another store's items, which the caller asks to clear first. */
    addToCart(shop: Cart["shop"], item: CartItem, replace = false): boolean {
      const cart = read();
      if (cart && cart.shop.id !== shop.id && !replace) return false;
      const items = cart && cart.shop.id === shop.id ? [...cart.items] : [];
      const at = items.findIndex((i) => i.variantId === item.variantId);
      if (at >= 0) items[at] = { ...item, quantity: Math.min(MAX_QUANTITY, items[at]!.quantity + item.quantity) };
      else if (items.length < MAX_LINES) items.push(item);
      write({ shop, items });
      return true;
    },
    setQuantity(variantId: string, quantity: number) {
      const cart = read();
      if (!cart) return;
      const items =
        quantity <= 0 ? cart.items.filter((i) => i.variantId !== variantId) : cart.items.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(MAX_QUANTITY, quantity) } : i));
      write({ ...cart, items });
    },
    /** Refreshes what the cart shows from a quote. */
    refreshItems(prices: { variantId: string; price: number; mrp: number | null }[]) {
      const cart = read();
      if (!cart) return;
      let changed = false;
      const items = cart.items.map((i) => {
        const p = prices.find((x) => x.variantId === i.variantId);
        if (!p || (p.price === i.price && p.mrp === i.mrp)) return i;
        changed = true;
        return { ...i, price: p.price, mrp: p.mrp };
      });
      if (changed) write({ ...cart, items });
    },
    clearCart: () => write(null),
  };
}

export type CartStore = ReturnType<typeof cartStore>;

export const CARTS: Record<StoreModule, CartStore> = {
  shop: cartStore("ruxstar.cart.v1", "ruxstar-cart"),
  grocery: cartStore("ruxstar.grocery-cart.v1", "ruxstar-grocery-cart"),
};

/** The cart on this device, kept in step across tabs. Undefined until the browser has read it. */
export function useCart(module: StoreModule = "shop"): Cart | null | undefined {
  const { subscribe, read } = CARTS[module];
  return useSyncExternalStore(subscribe, read, () => undefined);
}

export const cartCount = (cart: Cart | null | undefined) => cart?.items.reduce((s, i) => s + i.quantity, 0) ?? 0;

export const { addToCart, setQuantity, refreshItems, clearCart } = CARTS.shop;
