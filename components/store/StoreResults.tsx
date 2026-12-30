"use client";

import { useEffect, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { NoMatches, type ResultsProps } from "@/components/discover/NoMatches";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { ShopCardSkeleton } from "@/components/shop/ShopCard";
import { formError } from "@/lib/api/account";
import { STORE_API, type Diet, type ProductFilters, type StoreFilters } from "@/lib/api/store";
import { GROCERY_TYPE_LABEL, PRICE_RANGES, priceRange, STORE_TYPE_LABEL, type StoreModule } from "@/lib/store";
import { useGroceryCategories } from "./grocery";
import { ProductTile, StoreCard } from "./cards";
import { DIET_LABEL, DIETS } from "./DietMark";
import social from "@/components/social/social.module.css";
import { useKept } from "@/lib/kept";
import styles from "@/components/shop/shop.module.css";
import store from "./store.module.css";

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

function Cards({ filters, module, onClear }: { filters: StoreFilters; module: StoreModule; onClear: () => void }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => STORE_API[module].listStores(filters, cursor), undefined, `${module}|${JSON.stringify(filters)}`);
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
    return (
      <NoMatches
        title={`No ${words.many} match`}
        none={{ title: `No ${words.many} yet`, text: words.empty }}
        narrowed={Boolean(filters.q || filters.type)}
        city={filters.city}
        onClear={onClear}
      >
        {`Try another kind of ${words.many.slice(0, -1)} or name.`}
      </NoMatches>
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

/** Products across shops for Discover: the Shopping page, or one grocery aisle. */
function Products({ filters, module, onClear }: { filters: ProductFilters; module: StoreModule; onClear: () => void }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => STORE_API[module].listProducts(filters, cursor), undefined, `aisle|${JSON.stringify(filters)}`);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <p className={styles.faint}>Loading products…</p>;
  if (error && items.length === 0) return <Failed error={error} reload={reload} />;
  if (items.length === 0 && module === "shop") {
    return (
      <NoMatches
        title="No products match"
        none={{ title: "No products yet", text: "Products from every shop on Ruxstar show up here as soon as they go on sale." }}
        narrowed={Boolean(filters.q || filters.type || filters.priceMin || filters.priceMax || filters.inStock)}
        city={filters.city}
        onClear={onClear}
      >
        Try another category, price or word.
      </NoMatches>
    );
  }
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
            <ProductTile product={p} eager={i < 4} across />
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
 * Local shops open on Shopping, every shop's products in one place. Grocery also has aisles: picking one shows that aisle's products across stores.
 */
export default function StoreResults({ q, city, onClear, module = "shop" }: ResultsProps & { module?: StoreModule }) {
  const [type, setType] = useKept(`${module}.type`, "");
  const [aisle, setAisle] = useKept(`${module}.aisle`, "");
  const [diet, setDiet] = useKept<Diet | "">(`${module}.diet`, "");
  const [view, setView] = useKept<"products" | "shops">("shop.view", "products");
  const [price, setPrice] = useKept("shop.price", "");
  const [stock, setStock] = useKept("shop.stock", "");
  const categories = useGroceryCategories(module === "grocery");
  const shopping = module === "shop" && view === "products";

  const words = WORDS[module];
  const where = { ...(q ? { q: q.slice(0, 60) } : {}), ...(city.length >= 2 ? { city: city.slice(0, 60) } : {}) };
  const filters: StoreFilters = { ...where, ...(type ? { type } : {}) };
  return (
    <>
      <FilterRow label={module === "grocery" ? "Grocery filters" : "Shop filters"}>
        {module === "shop" && (
          <FilterSelect
            label="Show"
            value={view}
            onChange={setView}
            options={[
              { value: "products", label: "Products" },
              { value: "shops", label: "Shops" },
            ]}
          />
        )}
        {module === "grocery" && (
          <FilterSelect
            label="Aisle"
            value={aisle}
            onChange={setAisle}
            options={[{ value: "", label: "Stores" }, ...(categories ?? []).map((c) => ({ value: c.key, label: c.label }))]}
          />
        )}
        {aisle && (
          <FilterSelect
            label="Veg or non-veg"
            value={diet}
            onChange={setDiet}
            options={[{ value: "", label: "Any food" }, ...DIETS.map((d) => ({ value: d, label: DIET_LABEL[d] }))]}
          />
        )}
        {!aisle && (
          <FilterSelect
            label={shopping ? "Category" : words.kind}
            value={type}
            onChange={setType}
            options={[{ value: "", label: shopping ? "All categories" : `All ${words.many}` }, ...TYPES[module].map(([value, label]) => ({ value, label }))]}
          />
        )}
        {shopping && (
          <>
            <FilterSelect
              label="Price"
              value={price}
              onChange={setPrice}
              options={[{ value: "", label: "Any price" }, ...Object.entries(PRICE_RANGES).map(([value, r]) => ({ value, label: r.label }))]}
            />
            <FilterSelect
              label="Stock"
              value={stock}
              onChange={setStock}
              options={[
                { value: "", label: "All products" },
                { value: "in", label: "In stock only" },
              ]}
            />
          </>
        )}
      </FilterRow>
      {shopping ? (
        <Products
          key={`${filters.q ?? ""}|${type}|${price}|${stock}|${filters.city ?? ""}`}
          module="shop"
          filters={{ ...filters, ...priceRange(price), ...(stock ? { inStock: true } : {}) }}
          onClear={() => {
            setType("");
            setPrice("");
            setStock("");
            onClear();
          }}
        />
      ) : aisle ? (
        <Products module="grocery" onClear={onClear} key={`${where.q ?? ""}|${aisle}|${diet}|${where.city ?? ""}`} filters={{ ...where, category: aisle, inStock: true, ...(diet ? { diet } : {}) }} />
      ) : (
        <Cards
          key={`${module}|${filters.q ?? ""}|${type}|${filters.city ?? ""}`}
          filters={filters}
          module={module}
          onClear={() => {
            setType("");
            onClear();
          }}
        />
      )}
    </>
  );
}
