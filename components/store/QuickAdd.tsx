"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { Stepper } from "@/components/stays/pieces";
import type { ProductCard, ProductChoice } from "@/lib/api/store-types";
import { money } from "@/lib/api/shops";
import type { StoreModule } from "@/lib/store";
import { CARTS, MAX_QUANTITY, useCart } from "./cart";
import styles from "./store.module.css";

const choiceText = (c: ProductChoice) => c.options.map((o) => o.value).join(" · ");

/** Picks a size or pack and adds it without opening the product; once it's in the cart, its quantity. */
export function QuickAdd({ product, module }: { product: ProductCard; module: StoreModule }) {
  const choices = product.choices ?? [];
  const cart = useCart(module);
  const [picked, setPicked] = useState(() => (choices.find((c) => c.stock > 0) ?? choices[0])?.variantId ?? "");
  const choice = choices.find((c) => c.variantId === picked) ?? choices[0];
  if (!choice || !product.inStock) return null;
  const inCart = cart?.shop.id === product.business.id ? (cart.items.find((i) => i.variantId === choice.variantId)?.quantity ?? 0) : 0;

  const add = () => {
    const item = {
      productId: product.id,
      variantId: choice.variantId,
      quantity: 1,
      title: product.title,
      options: choice.options,
      price: choice.price,
      mrp: choice.mrp,
      photoUrl: product.photo?.url ?? null,
    };
    const from = { id: product.business.id, name: product.business.name };
    if (CARTS[module].addToCart(from, item)) return;
    if (window.confirm(`Your cart has items from ${cart?.shop.name ?? "another shop"}. Clear them and add this?`)) CARTS[module].addToCart(from, item, true);
  };

  return (
    <div className={styles.quick}>
      {choices.length > 1 ? (
        <select className={styles.quickPick} value={choice.variantId} aria-label={`Size of ${product.title}`} onChange={(e) => setPicked(e.target.value)}>
          {choices.map((c) => (
            <option key={c.variantId} value={c.variantId} disabled={c.stock <= 0}>
              {`${choiceText(c)} · ${c.stock > 0 ? money(c.price) : "Sold out"}`}
            </option>
          ))}
        </select>
      ) : (
        choice.options.length > 0 && <span className={styles.quickOne}>{choiceText(choice)}</span>
      )}
      {inCart > 0 ? (
        <Stepper
          value={inCart}
          min={0}
          max={Math.max(inCart, Math.min(choice.stock, MAX_QUANTITY))}
          onChange={(n) => CARTS[module].setQuantity(choice.variantId, n)}
          label={`of ${product.title}`}
        />
      ) : (
        <Button variant="secondary" disabled={choice.stock <= 0} aria-label={`Add ${product.title} to cart`} onClick={add}>
          {choice.stock > 0 ? "Add" : "Sold out"}
        </Button>
      )}
    </div>
  );
}
