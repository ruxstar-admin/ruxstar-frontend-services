"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink, Icon } from "@/components/ui";
import { NoMatches } from "@/components/discover/NoMatches";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { ShopCardSkeleton } from "@/components/shop/ShopCard";
import { formError } from "@/lib/api/account";
import { listGigs, type GigsQuery } from "@/lib/api/gigs";
import { GigCard } from "./GigCard";
import { useGigsRules } from "./use-gigs";
import social from "@/components/social/social.module.css";
import { useKept } from "@/lib/kept";
import styles from "@/components/shop/shop.module.css";

/** Waits this long after the last keystroke before filtering by city. */
const CITY_DELAY_MS = 350;

function Cards({ query, onClear }: { query: GigsQuery; onClear: () => void }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => listGigs(query, cursor), undefined, `gigs|${JSON.stringify(query)}`);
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
      <Empty title="Could not load gigs">
        <p>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </Empty>
    );
  }
  if (items.length === 0) {
    return (
      <NoMatches
        title="No gigs match"
        none={{ title: "No gigs yet", text: "Designers, editors, writers and more show their packages here as soon as they start." }}
        narrowed={Boolean(Object.keys(query).length > 0)}
        city={undefined}
        onClear={onClear}
        start={
          <ButtonLink href="/freelance" variant="secondary">
            Offer your service
          </ButtonLink>
        }
      >
        Try another category, city or word.
      </NoMatches>
    );
  }
  return (
    <>
      <ul className={styles.grid}>
        {items.map((gig, i) => (
          <li key={gig.id}>
            <GigCard gig={gig} index={i} eager={i < 3} />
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

/** Freelancers' gigs for Discover: a category and a city. The search box matches titles and names. Same as the app. */
export default function GigResults({ q, onClear }: { q: string; onClear: () => void }) {
  const rules = useGigsRules();
  const [category, setCategory] = useKept("gigs.category", "");
  const [cityText, setCityText] = useKept("gigs.cityText", "");
  const [city, setCity] = useKept("gigs.city", "");

  useEffect(() => {
    const t = setTimeout(() => setCity(cityText.trim()), CITY_DELAY_MS);
    return () => clearTimeout(t);
  }, [cityText]);

  if (!rules.data) {
    if (rules.error) {
      return (
        <Empty title="Could not load freelancers">
          <p>{formError(rules.error).message}</p>
          <Button variant="secondary" onClick={rules.reload}>
            Try again
          </Button>
        </Empty>
      );
    }
    return (
      <div className={styles.grid} aria-busy>
        <ShopCardSkeleton />
        <ShopCardSkeleton />
      </div>
    );
  }

  const query: GigsQuery = {
    ...(q ? { q: q.slice(0, 60) } : {}),
    ...(city.length >= 2 ? { city: city.slice(0, 60) } : {}),
    ...(category ? { category } : {}),
  };
  return (
    <>
      <FilterRow label="Gig filters">
        <FilterSelect
          label="Category"
          value={category}
          onChange={setCategory}
          options={[{ value: "", label: "Every category" }, ...rules.data.categories.map((c) => ({ value: c.key, label: c.label }))]}
        />
      </FilterRow>
      <label className={social.searchBox}>
        <Icon name="map-pin" size={20} />
        <input
          className={social.searchInput}
          type="search"
          value={cityText}
          onChange={(e) => setCityText(e.target.value)}
          placeholder="Freelancers in any city"
          aria-label="City"
          autoComplete="address-level2"
          maxLength={60}
        />
      </label>
      <Cards
        key={JSON.stringify(query)}
        query={query}
        onClear={() => {
          setCategory("");
          setCityText("");
          setCity("");
          onClear();
        }}
      />
    </>
  );
}
