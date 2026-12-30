"use client";

import { useEffect, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { ShopCardSkeleton } from "@/components/shop/ShopCard";
import { formError } from "@/lib/api/account";
import { listCategories, listPlaces, type Audience, type Category, type PlaceFilters } from "@/lib/api/appointments";
import { AUDIENCE_LABEL, PLACE_KINDS, type PlaceKind } from "@/lib/appointments";
import { PlaceCard } from "./PlaceCard";
import social from "@/components/social/social.module.css";
import styles from "@/components/shop/shop.module.css";

const DEBOUNCE_MS = 300;

function Cards({ kind, filters }: { kind: PlaceKind; filters: PlaceFilters }) {
  const { module, places, noneYet } = PLACE_KINDS[kind];
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => listPlaces(module, filters, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);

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
  if (error && items.length === 0) {
    return (
      <div className={social.failed} role="alert">
        <p>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (items.length === 0) {
    const searching = Boolean(filters.q || filters.category || filters.city || filters.audience);
    return (
      <Empty title={searching ? `No ${places} match` : `No ${places} yet`}>
        <p>{searching ? "Try another category, city or name." : noneYet}</p>
      </Empty>
    );
  }
  return (
    <>
      <ul className={styles.grid}>
        {items.map((place, i) => (
          <li key={place.id}>
            <PlaceCard place={place} index={i} eager={i < 3} />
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

/**
 * Salons, clinics or hospitals taking bookings, for Discover, with a button for each: filter by category and city, and
 * salons by who they serve; the search box matches place and business names. The city stays when the kind changes. Same as
 * the app.
 */
export default function PlaceResults({
  kind,
  kinds,
  onKind,
  q,
}: {
  kind: PlaceKind;
  /** The ones open to this person, in the order shown. */
  kinds: readonly PlaceKind[];
  onKind: (kind: PlaceKind) => void;
  q: string;
}) {
  const { module, label } = PLACE_KINDS[kind];
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState("");
  const [audience, setAudience] = useState<Audience | "">("");
  const [cityText, setCityText] = useState("");
  const [city, setCity] = useState("");

  const [seen, setSeen] = useState(kind);
  if (seen !== kind) {
    setSeen(kind);
    setCategory("");
    setAudience("");
  }

  useEffect(() => {
    let live = true;
    listCategories(module).then(
      (found) => live && setCategories(found),
      () => undefined,
    );
    return () => {
      live = false;
      setCategories([]);
    };
  }, [module]);

  useEffect(() => {
    const t = setTimeout(() => setCity(cityText.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [cityText]);

  const filters: PlaceFilters = {
    ...(kind === "salon" ? {} : { kind }),
    ...(q ? { q: q.slice(0, 60) } : {}),
    ...(category ? { category } : {}),
    ...(audience ? { audience } : {}),
    ...(city.length >= 2 ? { city: city.slice(0, 60) } : {}),
  };
  return (
    <>
      <div className={styles.kinds} role="group" aria-label="Appointments">
        {kinds.map((k) => (
          <button key={k} type="button" className={styles.kind} aria-pressed={k === kind} onClick={() => onKind(k)}>
            <Icon name={PLACE_KINDS[k].icon} size={22} />
            <span>{PLACE_KINDS[k].label}</span>
          </button>
        ))}
      </div>
      <h2 className={styles.allTitle}>{label}</h2>
      <FilterRow label={`${label} filters`}>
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
        {categories.length > 0 && (
          <FilterSelect
            label={module === "clinic" ? "Speciality" : "Category"}
            value={category}
            onChange={setCategory}
            options={[{ value: "", label: module === "clinic" ? "All specialities" : "All categories" }, ...categories.map((c) => ({ value: c.key, label: c.name }))]}
          />
        )}
        {module === "salon" && (
          <FilterSelect<Audience | "">
            label="For"
            value={audience}
            onChange={setAudience}
            options={[
              { value: "", label: "Everyone" },
              { value: "women", label: AUDIENCE_LABEL.women },
              { value: "men", label: AUDIENCE_LABEL.men },
            ]}
          />
        )}
      </FilterRow>
      <Cards key={`${kind}|${filters.q ?? ""}|${category}|${audience}|${filters.city ?? ""}`} kind={kind} filters={filters} />
    </>
  );
}
