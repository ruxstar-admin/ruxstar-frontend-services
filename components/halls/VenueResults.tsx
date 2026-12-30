"use client";

import { useEffect, useId, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { NoMatches, type ResultsProps } from "@/components/discover/NoMatches";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { ShopCardSkeleton } from "@/components/shop/ShopCard";
import { formError } from "@/lib/api/account";
import { listVenues, type VenueFilters } from "@/lib/api/halls";
import { money } from "@/lib/api/shops";
import { istToday } from "@/lib/halls";
import { VenueCard } from "./VenueCard";
import social from "@/components/social/social.module.css";
import { useKept } from "@/lib/kept";
import styles from "@/components/shop/shop.module.css";

/** What the venue has: one of these, or together. */
const HAS = [
  { value: "", label: "Anything" },
  { value: "parking", label: "Parking" },
  { value: "ac", label: "AC" },
  { value: "catering", label: "Catering" },
  { value: "parking,ac", label: "Parking and AC" },
  { value: "parking,ac,catering", label: "All three" },
] as const;
const GUESTS = ["50", "100", "200", "300", "500", "1000"] as const;
/** Rupees, against each venue's cheapest session. */
const BUDGETS = ["25000", "50000", "100000", "200000"] as const;

function Cards({ filters, onClear }: { filters: VenueFilters; onClear: () => void }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => listVenues(filters, cursor), undefined, `halls|${JSON.stringify(filters)}`);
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
        title="No venues match"
        none={{ title: "No venues yet", text: "Function halls and banquet halls on Ruxstar show up here as soon as they open for bookings." }}
        narrowed={Boolean(filters.q || filters.guests || filters.date || filters.maxPrice || filters.parking || filters.ac || filters.catering)}
        city={filters.city}
        onClear={onClear}
      >
        Try another date, guest count or budget.
      </NoMatches>
    );
  }
  return (
    <>
      <ul className={styles.grid}>
        {items.map((venue, i) => (
          <li key={venue.id}>
            <VenueCard venue={venue} index={i} eager={i < 3} />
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
 * Function halls taking bookings, for Discover: filter by city, guests and a date with a session free; the search box
 * matches venue and business names. The budget is against each venue's cheapest session.
 */
export default function VenueResults({ q, city, onClear }: ResultsProps) {
  const dateId = useId();
  const [guests, setGuests] = useKept("halls.guests", "");
  const [date, setDate] = useKept("halls.date", "");
  const [price, setPrice] = useKept("halls.price", "");
  const [has, setHas] = useKept<(typeof HAS)[number]["value"]>("halls.has", "");
  const [today] = useState(() => istToday());

  const filters: VenueFilters = {
    ...(q ? { q: q.slice(0, 60) } : {}),
    ...(city.length >= 2 ? { city: city.slice(0, 60) } : {}),
    ...(guests ? { guests: Number(guests) } : {}),
    ...(date && date >= today ? { date } : {}),
    ...(price ? { maxPrice: Number(price) * 100 } : {}),
    ...Object.fromEntries(has.split(",").filter(Boolean).map((k) => [k, true])),
  };
  return (
    <>
      <FilterRow label="Function hall filters">
        <FilterSelect
          label="Guests"
          value={guests}
          onChange={setGuests}
          options={[{ value: "", label: "Any size" }, ...GUESTS.map((g) => ({ value: g, label: `${Number(g).toLocaleString("en-IN")}+ guests` }))]}
        />
        <div className={styles.filter}>
          <label className={styles.filterLabel} htmlFor={dateId}>
            Free on
          </label>
          <input id={dateId} className={styles.filterControl} data-set={date ? true : undefined} type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <FilterSelect
          label="Budget"
          value={price}
          onChange={setPrice}
          options={[{ value: "", label: "Any price" }, ...BUDGETS.map((b) => ({ value: b, label: `Up to ${money(Number(b) * 100)}` }))]}
        />
        <FilterSelect label="Has" value={has} onChange={setHas} options={HAS} />
      </FilterRow>
      <Cards
        key={`${filters.q ?? ""}|${filters.city ?? ""}|${guests}|${filters.date ?? ""}|${price}|${has}`}
        filters={filters}
        onClear={() => {
          setGuests("");
          setDate("");
          setPrice("");
          setHas("");
          onClear();
        }}
      />
    </>
  );
}
