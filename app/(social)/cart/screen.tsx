"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, ButtonLink, Icon } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { PriceLine } from "@/components/stays/pieces";
import { CartLines } from "@/components/store/CartLines";
import { CARTS, cartCount, useCart } from "@/components/store/cart";
import { chooseMethod, useMethod } from "@/components/store/method";
import { MethodChoice } from "@/components/store/MethodChoice";
import { money } from "@/lib/api/shops";
import { STORE_API, type StoreDetail } from "@/lib/api/store";
import { plural, STORE_KIND, type StoreModule } from "@/lib/store";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";

/** The cart's store, for its delivery, pickup and smallest order. Null until it's known. */
function useStore(module: StoreModule, storeId: string | undefined): StoreDetail | null {
  const [store, setStore] = useState<StoreDetail | null>(null);
  useEffect(() => {
    if (!storeId) return;
    let live = true;
    STORE_API[module].getStore(storeId).then(
      (s) => live && setStore(s),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [module, storeId]);
  return store && store.id === storeId ? store : null;
}

/** The cart on this device: one store's items, quantities and what they come to. Checkout prices them again. */
export function CartScreen({ module = "shop" }: { module?: StoreModule }) {
  const kind = STORE_KIND[module];
  const cart = useCart(module);
  const from = useStore(module, cart?.shop.id);
  const minOrder = module === "grocery" ? (from?.setup.minOrder ?? null) : null;
  const method = useMethod(cart?.shop.id ?? "", from?.setup ?? null);

  if (cart === undefined)
    return (
      <div className={order.page} aria-busy>
        <div className={shop.skeletonCard} />
      </div>
    );
  if (!cart)
    return (
      <Empty title="Your cart is empty">
        <p>{module === "grocery" ? "Find a grocery store near you and add what you need. An order is from one store." : "Find a shop near you and add what you need. An order is from one shop."}</p>
        <ButtonLink href={kind.find} variant="secondary">
          {module === "grocery" ? "Find grocery stores" : "Find shops"}
        </ButtonLink>
      </Empty>
    );

  const items = cart.items.reduce((s, i) => s + i.price * i.quantity, 0);
  const mrp = cart.items.reduce((s, i) => s + (i.mrp && i.mrp > i.price ? i.mrp : i.price) * i.quantity, 0);
  const count = cartCount(cart);
  const short = minOrder !== null && items < minOrder ? minOrder - items : 0;

  return (
    <div className={order.page}>
      <div className={order.titleRow}>
        <h1 className={events.eventTitle}>Your cart</h1>
        <Button
          variant="ghost"
          onClick={() => {
            if (window.confirm("Remove everything from your cart?")) CARTS[module].clearCart();
          }}
        >
          Clear cart
        </Button>
      </div>
      <p className={order.small}>
        {"From "}
        <Link href={kind.store(cart.shop.id)} className={events.textLink}>
          {cart.shop.name}
        </Link>
      </p>

      <section className={order.section} aria-label="Items">
        <CartLines items={cart.items} module={module} />
      </section>

      {from && (from.setup.delivery || from.setup.pickup) && <MethodChoice shop={from} method={method} onChange={(m) => chooseMethod(from.id, m)} word={kind.word} />}

      <section className={order.section} aria-label="Total">
        <dl className={order.prices}>
          {mrp > items && <PriceLine label="MRP" amount={mrp} />}
          {mrp > items && <PriceLine label="You save" amount={mrp - items} minus />}
          <PriceLine label={`Items (${plural(count, "item")})`} amount={items} strong />
        </dl>
        <p className={order.faint}>
          {method === "pickup"
            ? "No delivery fee: you collect it. Other fees and offers are added at checkout, where prices and stock are checked again."
            : "Delivery, fees and offers are added at checkout, where prices and stock are checked again."}
        </p>
      </section>

      {short > 0 && (
        <div className={order.news} role="status">
          <strong>{`Smallest order ${money(minOrder!)}`}</strong>
          <p className={order.small}>{`Add ${money(short)} more from ${cart.shop.name} to check out.`}</p>
        </div>
      )}

      <div className={order.actions}>
        {short > 0 ? (
          <Button size="lg" disabled icon={<Icon name="arrow-right" size={18} />}>
            Checkout
          </Button>
        ) : (
          <ButtonLink href={kind.checkout} size="lg" icon={<Icon name="arrow-right" size={18} />}>
            Checkout
          </ButtonLink>
        )}
        <ButtonLink href={kind.store(cart.shop.id)} variant="secondary">
          Keep shopping
        </ButtonLink>
      </div>
    </div>
  );
}
