"use client";

import { useEffect, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { ShopCardSkeleton } from "@/components/shop/ShopCard";
import { formError } from "@/lib/api/account";
import { STORE_API, type ProductFilters, type StoreFilters } from "@/lib/api/store";
import { GROCERY_TYPE_LABEL, STORE_TYPE_LABEL, type StoreModule } from "@/lib/store";
import { useGroceryCategories } from "./grocery";
import { ProductTile, StoreCard } from "./cards";
import social from "@/components/social/social.module.css";
import styles from "@/components/shop/shop.module.css";
import store from "./store.module.css";

const DEBOUNCE_MS = 300;
const TYPES: Record<StoreModule, [string, string][]> = { shop: Object.entries(STORE_TYPE_LABEL), grocery: Object.entries(GROCERY_TYPE_LABEL) };
const WORDS: Record<StoreModule, { many: string; kind: string; empty: string }> = {
  shop: { many: "shops", kind: "Kind of shop", empty: "Local shops on Ruxstar show up here as soon as they open." },
  grocery: { many: "stores", kind: "Kind of store", empty: "Grocery stores on Ruxstar show up here as soon as they open." },
};

function Failed({ error, reload }: { error: unknown; reload: () => void }) {
  return (
    <div className={social.failed} role="alert">
      <p>{formError(error).message}</p>
      <Button variant="secondary" onClick={reload}>
        Try again
      </Button>
    </div>
  );
}

function Cards({ filters, module }: { filters: StoreFilters; module: StoreModule }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => STORE_API[module].listStores(filters, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
  const words = WORDS[module];

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) {
    return (
      <div className={styles.grid} aria-busy>
        <ShopCardSkeleton />
        <ShopCardSkeleton />
        <ShopCardSkeleton />
      </div>
    );
  }
  if (error && items.length === 0) return <Failed error={error} reload={reload} />;
  if (items.length === 0) {
    const searching = Boolean(filters.q || filters.type || filters.city);
    return (
      <Empty title={searching ? `No ${words.many} match` : `No ${words.many} yet`}>
        <p>{searching ? `Try another kind of ${words.many.slice(0, -1)}, city or name.` : words.empty}</p>
      </Empty>
    );
  }
  return (
    <>
      <ul className={styles.grid}>
        {items.map((s, i) => (
          <li key={s.id}>
            <StoreCard store={s} index={i} eager={i < 3} module={module} />
          </li>
        ))}
      </ul>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && (
        <div className={styles.grid} aria-busy>
          <ShopCardSkeleton />
        </div>
      )}
    </>
  );
}

/** Grocery products in one aisle across stores, for Discover. */
function Products({ filters }: { filters: ProductFilters }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => STORE_API.grocery.listProducts(filters, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <p className={styles.faint}>Loading products…</p>;
  if (error && items.length === 0) return <Failed error={error} reload={reload} />;
  if (items.length === 0) {
    return (
      <Empty title="Nothing in this aisle yet">
        <p>Try another aisle, city or name, or browse the stores.</p>
      </Empty>
    );
  }
  return (
    <>
      <ul className={store.products}>
        {items.map((p, i) => (
          <li key={p.id}>
            <ProductTile product={p} eager={i < 4} />
          </li>
        ))}
      </ul>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <p className={styles.faint}>Loading more…</p>}
    </>
  );
}

/**
 * Local shops or grocery stores for Discover: filter by kind and city; the search box matches names. Same as the app.
 * Grocery also has aisles: picking one shows that aisle's products across stores.
 */
export default function StoreResults({ q, module = "shop" }: { q: string; module?: StoreModule }) {
  const [type, setType] = useState("");
  const [aisle, setAisle] = useState("");
  const [cityText, setCityText] = useState("");
  const [city, setCity] = useState("");
  const categories = useGroceryCategories(module === "grocery");

  useEffect(() => {
    const t = setTimeout(() => setCity(cityText.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [cityText]);

  const words = WORDS[module];
  const where = { ...(q ? { q: q.slice(0, 60) } : {}), ...(city.length >= 2 ? { city: city.slice(0, 60) } : {}) };
  const filters: StoreFilters = { ...where, ...(type ? { type } : {}) };
  return (
    <>
      <FilterRow label={module === "grocery" ? "Grocery filters" : "Shop filters"}>
        {module === "grocery" && (
          <FilterSelect
            label="Aisle"
            value={aisle}
            onChange={setAisle}
            options={[{ value: "", label: "Stores" }, ...(categories ?? []).map((c) => ({ value: c.key, label: c.label }))]}
          />
        )}
        {!aisle && (
          <FilterSelect
            label={words.kind}
            value={type}
            onChange={setType}
            options={[{ value: "", label: `All ${words.many}` }, ...TYPES[module].map(([value, label]) => ({ value, label }))]}
          />
        )}
      </FilterRow>
      <label className={social.searchBox}>
        <Icon name="map-pin" size={20} />
        <input
          className={social.searchInput}
          type="search"
          value={cityText}
          onChange={(e) => setCityText(e.target.value)}
          placeholder="Any city"
          aria-label="City"
          autoComplete="address-level2"
          maxLength={60}
        />
      </label>
      {aisle ? (
        <Products key={`${where.q ?? ""}|${aisle}|${where.city ?? ""}`} filters={{ ...where, category: aisle, inStock: true }} />
      ) : (
        <Cards key={`${module}|${filters.q ?? ""}|${type}|${filters.city ?? ""}`} filters={filters} module={module} />
      )}
    </>
  );
}
