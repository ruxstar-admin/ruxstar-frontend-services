"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Stepper } from "@/components/stays/pieces";
import { PriceTag } from "@/components/store/cards";
import { CARTS, MAX_QUANTITY, useCart } from "@/components/store/cart";
import { QuickAdd } from "@/components/store/QuickAdd";
import store from "@/components/store/store.module.css";
import { Button, ButtonLink, Icon } from "@/components/ui";
import { ratingShort } from "@/lib/api/reviews";
import { money } from "@/lib/api/shops";
import type { Offer, Post, PostOffer } from "@/lib/api/social";
import { countPosts } from "@/lib/api/visits";
import { listingOf, OFFER_ACTION, offerHref, offerPrice } from "@/lib/listings";
import { STORE_KIND, type StoreModule } from "@/lib/store";
import styles from "./PostCard.module.css";

type Product = NonNullable<Offer["product"]>;

/** Straight to checkout with this product: one tap when there's nothing to choose, else its size and how many first. */
function BuyNow({ product, module, onOpen }: { product: Product; module: StoreModule; onOpen: () => void }) {
  const router = useRouter();
  const cart = useCart(module);
  const choices = product.choices ?? [];
  const [picked, setPicked] = useState(() => (choices.find((c) => c.stock > 0) ?? choices[0])?.variantId ?? "");
  const [quantity, setQuantity] = useState(1);
  const choice = choices.find((c) => c.variantId === picked) ?? choices[0];
  if (!choice) return null;
  const many = choices.length > 1;
  const max = Math.max(1, Math.min(choice.stock, MAX_QUANTITY));
  const count = Math.min(quantity, max);

  const buy = () => {
    onOpen();
    const item = {
      productId: product.id,
      variantId: choice.variantId,
      quantity: count,
      title: product.title,
      options: choice.options,
      price: choice.price,
      mrp: choice.mrp,
      photoUrl: product.photo?.url ?? null,
    };
    const from = { id: product.business.id, name: product.business.name };
    // Already in the cart: set how many instead of adding again, so a second tap never doubles it.
    if (cart?.shop.id === from.id && cart.items.some((i) => i.variantId === item.variantId)) CARTS[module].setQuantity(item.variantId, count);
    else if (!CARTS[module].addToCart(from, item)) {
      if (!window.confirm(`Your cart has items from ${cart?.shop.name ?? "another shop"}. Clear them and buy this?`)) return;
      CARTS[module].addToCart(from, item, true);
    }
    router.push(STORE_KIND[module].checkout);
  };

  return (
    <div className={styles.buy}>
      {many && (
        <>
          <select className={store.quickPick} value={choice.variantId} aria-label={`Size of ${product.title}`} onChange={(e) => setPicked(e.target.value)}>
            {choices.map((c) => (
              <option key={c.variantId} value={c.variantId} disabled={c.stock <= 0}>
                {`${c.options.map((o) => o.value).join(" · ")} · ${c.stock > 0 ? money(c.price) : "Sold out"}`}
              </option>
            ))}
          </select>
          <Stepper value={count} min={1} max={max} onChange={setQuantity} label={`of ${product.title}`} />
        </>
      )}
      <Button onClick={buy} disabled={choice.stock <= 0} aria-label={`Buy ${product.title} now`}>
        {many ? `Buy now · ${money(choice.price * count)}` : OFFER_ACTION.buy}
      </Button>
    </div>
  );
}

/** The product or service a business post is about, at today's price and stock, with its one button and Visit shop. */
export function OfferLine({ post, offer }: { post: Post; offer: PostOffer }) {
  const business = post.business!;
  const href = offerHref(business.module, offer);
  // A business with several pages has no single one, so its owner's Business tab lists them.
  const shop = listingOf(business)?.href ?? `/u/${post.author.username}#business`;
  const opened = () => void countPosts("product", [post.id]);
  const product = offer.product;
  const kind: StoreModule = product?.grocery ? "grocery" : "shop";

  return (
    <div className={styles.offer}>
      <Link href={href} className={styles.offerItem} onClick={opened}>
        <span className={styles.offerPhoto}>{offer.photo ? <img src={offer.photo.url} alt="" loading="lazy" decoding="async" /> : <Icon name="bag" size={24} />}</span>
        <span className={styles.offerText}>
          <strong>{offer.title}</strong>
          {product ? <PriceTag price={product.priceFrom} mrp={product.mrpFrom} from={(product.choices?.length ?? 0) > 1} unit={product.unit} /> : offerPrice(offer) && <span>{offerPrice(offer)}</span>}
          {offer.rating.count > 0 && (
            <span className={styles.offerNote}>
              <Icon name="star" size={12} filled /> {ratingShort(offer.rating)}
            </span>
          )}
          {!offer.available && <span className={styles.offerWhy}>{offer.whyNot}</span>}
        </span>
      </Link>
      <div className={styles.offerButtons}>
        <ButtonLink href={shop} variant="secondary" onClick={() => void countPosts("shop", [post.id])}>
          Visit shop
        </ButtonLink>
        {!offer.available ? (
          <Button disabled>{OFFER_ACTION[offer.action]}</Button>
        ) : product && offer.action === "buy" ? (
          <BuyNow product={product} module={kind} onOpen={opened} />
        ) : product && offer.action === "cart" ? (
          <div className={styles.offerCart} onClick={opened}>
            <QuickAdd product={product} module={kind} />
          </div>
        ) : (
          <ButtonLink href={offerHref(business.module, offer, offer.action)} onClick={opened}>
            {OFFER_ACTION[offer.action]}
          </ButtonLink>
        )}
      </div>
    </div>
  );
}
