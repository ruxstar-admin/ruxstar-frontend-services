"use client";

import { useEffect, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { NoMatches, type ResultsProps } from "@/components/discover/NoMatches";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { ShopCardSkeleton } from "@/components/shop/ShopCard";
import { formError } from "@/lib/api/account";
import { listGrounds, listSports, type GroundFilters, type Sport } from "@/lib/api/turf";
import { GroundCard } from "./GroundCard";
import social from "@/components/social/social.module.css";
import { useKept } from "@/lib/kept";
import styles from "@/components/shop/shop.module.css";


function Cards({ filters, onClear }: { filters: GroundFilters; onClear: () => void }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => listGrounds(filters, cursor), undefined, `turf|${JSON.stringify(filters)}`);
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
    return (
      <NoMatches
        title="No grounds match"
        none={{ title: "No grounds yet", text: "Turfs, courts and nets on Ruxstar show up here as soon as they open for bookings." }}
        narrowed={Boolean(filters.q || filters.sport)}
        city={filters.city}
        onClear={onClear}
      >
        Try another sport or name.
      </NoMatches>
    );
  }
  return (
    <>
      <ul className={styles.grid}>
        {items.map((ground, i) => (
          <li key={ground.id}>
            <GroundCard ground={ground} index={i} eager={i < 3} />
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

/** Grounds taking bookings, for Discover: filter by sport and city; the search box matches ground and business names. Same as the app. */
export default function GroundResults({ q, city, onClear }: ResultsProps) {
  const [sports, setSports] = useState<Sport[]>([]);
  const [sport, setSport] = useKept("turf.sport", "");

  useEffect(() => {
    listSports().then(setSports, () => undefined);
  }, []);

  const filters: GroundFilters = { ...(q ? { q: q.slice(0, 60) } : {}), ...(sport ? { sport } : {}), ...(city.length >= 2 ? { city: city.slice(0, 60) } : {}) };
  return (
    <>
      <FilterRow label="Ground filters">
        {sports.length > 0 && (
          <FilterSelect label="Sport" value={sport} onChange={setSport} options={[{ value: "", label: "All sports" }, ...sports.map((s) => ({ value: s.key, label: s.name }))]} />
        )}
      </FilterRow>
      <Cards
        key={`${filters.q ?? ""}|${sport}|${filters.city ?? ""}`}
        filters={filters}
        onClear={() => {
          setSport("");
          onClear();
        }}
      />
    </>
  );
}
