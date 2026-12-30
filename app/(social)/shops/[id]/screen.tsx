"use client";

import { useVisit } from "@/components/vendor/use-visit";
import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink, Icon, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Fact } from "@/components/stays/pieces";
import { ProductTile } from "@/components/store/cards";
import { cartCount, useCart } from "@/components/store/cart";
import { DietChips } from "@/components/store/DietMark";
import { AisleChips, GroceryFacts } from "@/components/store/grocery";
import { chooseMethod, useMethod } from "@/components/store/method";
import { MethodChoice } from "@/components/store/MethodChoice";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { ratingLine } from "@/lib/api/reviews";
import { coverGradient, initialOf, money } from "@/lib/api/shops";
import type { Page } from "@/lib/api/social";
import { STORE_API, type Diet, type ProductCard, type StoreDetail } from "@/lib/api/store";
import { deliveryAreaLine, directionsUrl, feeLine, methodsLine, plural, STORE_KIND, storeTypeLabel, type StoreModule } from "@/lib/store";
import social from "@/components/social/social.module.css";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";
import styles from "@/components/store/store.module.css";

const DEBOUNCE_MS = 300;
const PAGE_SIZE = 24;

function Products({ storeId, q, aisle, diet, initial, module }: { storeId: string; q: string; aisle: string; diet: Diet | ""; initial?: Page<ProductCard>; module: StoreModule }) {
  const load = useCallback(
    (cursor?: string) => STORE_API[module].listProducts({ shop: storeId, ...(q ? { q } : {}), ...(aisle ? { category: aisle } : {}), ...(diet ? { diet } : {}) }, cursor, PAGE_SIZE),
    [storeId, q, aisle, diet, module],
  );
  const { items, loading, loadingMore, hasMore, moreFailed, error, more, reload } = usePages(load, initial);
  if (loading) {
    return (
      <ul className={styles.products} aria-busy>
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className={shop.skeletonCard} />
        ))}
      </ul>
    );
  }
  if (error && !items.length) {
    return (
      <div className={social.failed} role="alert">
        <p>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (!items.length) {
    return <p className={order.small}>{q ? "Nothing here matches. Try another word." : diet ? "Nothing here is marked that way. Try Any food." : aisle ? "Nothing in this aisle yet." : "No products yet. Check back soon."}</p>;
  }
  return (
    <>
      <ul className={styles.products}>
        {items.map((p, i) => (
          <li key={p.id}>
            <ProductTile product={p} eager={i < 4} />
          </li>
        ))}
      </ul>
      {moreFailed && error ? (
        <p className={order.error} role="alert">
          {formError(error).message}
        </p>
      ) : null}
      {hasMore && (
        <div>
          <Button variant="secondary" loading={loadingMore} onClick={more}>
            {moreFailed ? "Try again" : "Show more products"}
          </Button>
        </div>
      )}
    </>
  );
}

function StoreView({ store, products, module }: { store: StoreDetail; products: Page<ProductCard> | null; module: StoreModule }) {
  useVisit(store.id);
  const kind = STORE_KIND[module];
  const cart = useCart(module);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [aisle, setAisle] = useState("");
  const [diet, setDiet] = useState<Diet | "">("");
  const method = useMethod(store.id, store.setup);
  const food = module === "grocery" || store.type === "bakery" || store.type === "grocery" || store.type === "general_store";
  const { setup } = store;
  const photos = store.photos;
  const inCart = cart?.shop.id === store.id ? cartCount(cart) : 0;

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim().slice(0, 60)), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [text]);

  return (
    <div className={order.page}>
      {photos.length > 1 ? (
        <ul className={styles.gallery} aria-label="Photos">
          {photos.map((p, i) => (
            <li key={p.url}>
              <img src={p.url} width={p.width} height={p.height} alt={`Photo ${i + 1} of ${store.name}`} loading={i === 0 ? "eager" : "lazy"} decoding="async" />
            </li>
          ))}
        </ul>
      ) : photos[0] ? (
        <div className={styles.cover}>
          <img src={photos[0].url} width={photos[0].width} height={photos[0].height} alt={`Photo of ${store.name}`} decoding="async" />
        </div>
      ) : (
        <div className={shop.cover} style={{ background: coverGradient(store.name), borderRadius: "var(--radius-card)" }}>
          <span className={shop.initial} aria-hidden>
            {initialOf(store.name)}
          </span>
        </div>
      )}

      <div className={order.titleRow}>
        <div className={shop.head}>
          <h1 className={events.eventTitle}>{store.name}</h1>
          <p className={events.byLine}>{`${storeTypeLabel(store.type)} · ${[store.area, store.city].filter(Boolean).join(", ")}`}</p>
        </div>
        <Tag tone={store.open ? "success" : "neutral"}>{store.open ? "Open" : "Closed"}</Tag>
      </div>

      {!store.canOrder && store.whyNot && (
        <div className={order.news} role="status">
          <p className={order.small}>{store.whyNot}</p>
        </div>
      )}

      <div className={shop.panel}>
        <Fact icon="map-pin" title={store.address} detail={store.phone ? `Phone ${store.phone}` : null} />
        <Fact
          icon="truck"
          title={methodsLine(setup)}
          detail={[setup.delivery ? `${deliveryAreaLine(setup, store.city)} · ${feeLine(setup.deliveryFee)}` : null, setup.pickup ? `Pick up from the ${kind.word}` : null]
            .filter(Boolean)
            .join(" · ")}
        />
        {store.grocery && <GroceryFacts info={store.grocery} delivery={setup.delivery} />}
        {setup.minOrder > 0 && <Fact icon="bag" title={`Smallest order ${money(setup.minOrder)}`} />}
        <Fact icon="return" title={store.returnDays ? `Returns within ${plural(store.returnDays, "day")}` : "No returns"} detail={store.returnRule} />
        {store.rating.count > 0 && <Fact icon="star" title={ratingLine(store.rating)} detail={`Across the ${kind.word}’s products`} />}
        <a className={events.textLink} href={directionsUrl({ name: store.name, address: store.address, point: store.point })} target="_blank" rel="noreferrer">
          Get directions
        </a>
      </div>

      {(store.description || setup.notes) && (
        <section className={order.section}>
          <h2 className={order.overline}>About</h2>
          {store.description && <p className={shop.text}>{store.description}</p>}
          {setup.notes && <p className={order.small}>{setup.notes}</p>}
        </section>
      )}

      {setup.delivery && setup.pickup && <MethodChoice shop={store} method={method} onChange={(m) => chooseMethod(store.id, m)} word={kind.word} />}

      <section className={order.section}>
        <div className={styles.searchRow}>
          <h2 className={order.overline}>{`Products · ${store.products}`}</h2>
        </div>
        {store.products > 8 && (
          <label className={social.searchBox}>
            <Icon name="search" size={20} />
            <input
              className={social.searchInput}
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Search ${store.name}`}
              aria-label={`Search this ${kind.word}`}
              autoComplete="off"
              maxLength={60}
            />
          </label>
        )}
        {module === "grocery" && store.products > 0 && <AisleChips value={aisle} onChange={setAisle} />}
        {food && store.products > 0 && <DietChips value={diet} onChange={setDiet} />}
        <Products key={`${q}|${aisle}|${diet}`} storeId={store.id} q={q} aisle={aisle} diet={diet} module={module} initial={!q && !aisle && !diet && products ? products : undefined} />
      </section>

      {inCart > 0 && (
        <div className={shop.orderBar}>
          <span className={shop.orderText}>
            <strong>{`${plural(inCart, "item")} in your cart`}</strong>
            <span className={order.faint}>{store.name}</span>
          </span>
          <ButtonLink href={kind.cart} icon={<Icon name="bag" size={18} />}>
            View cart
          </ButtonLink>
        </div>
      )}
    </div>
  );
}

/**
 * A local shop or grocery store: photos, where it is, delivery or pickup with the fee, returns, and its products. The page
 * arrives from the server with the store and its first products; when you're signed in the store is fetched again here, so
 * its owner sees why nobody can order and everyone sees whether it is open right now. Grocery stores add their hours,
 * delivery windows and aisles.
 */
export function StoreScreen({
  id,
  initial,
  products,
  module = "shop",
}: {
  id: string;
  initial: StoreDetail | null;
  products: Page<ProductCard> | null;
  module?: StoreModule;
}) {
  const me = useMe();
  const [full, setFull] = useState<StoreDetail | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(
    () =>
      STORE_API[module].getStore(id).then(
        (s) => {
          setFull(s);
          setError(null);
        },
        (err: unknown) => setError(err),
      ),
    [id, module],
  );

  useEffect(() => {
    if (me === undefined) return;
    if (me === null) {
      if (!initial) void load();
      return;
    }
    void load();
  }, [me, load, initial]);

  const store = full ?? initial;
  if (store) return <StoreView store={store} products={products} module={module} />;
  if (error) {
    const gone = error instanceof ApiError && error.status === 404;
    const word = STORE_KIND[module].word;
    return (
      <Empty title={gone ? `${word.charAt(0).toUpperCase()}${word.slice(1)} not found` : `Could not load this ${word}`}>
        <p>{gone ? "It may have closed on Ruxstar or the link is wrong." : formError(error).message}</p>
        {gone ? (
          <ButtonLink href={STORE_KIND[module].find} variant="secondary">
            {module === "grocery" ? "Find grocery stores" : "Find shops"}
          </ButtonLink>
        ) : (
          <Button variant="secondary" icon={<Icon name="refresh" size={16} />} onClick={() => void load()}>
            Try again
          </Button>
        )}
      </Empty>
    );
  }
  return (
    <div className={order.page} aria-busy>
      <div className={shop.skeletonCard} />
    </div>
  );
}
