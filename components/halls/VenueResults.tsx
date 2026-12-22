"use client";

import { useEffect, useId, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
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
import styles from "@/components/shop/shop.module.css";

const DEBOUNCE_MS = 300;
const GUESTS = ["50", "100", "200", "300", "500", "1000"] as const;
/** Rupees. The API has no price filter, so these narrow the venues already loaded by their lowest session price. */
const BUDGETS = ["25000", "50000", "100000", "200000"] as const;

function Cards({ filters, maxPrice }: { filters: VenueFilters; maxPrice: number | null }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => listVenues(filters, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
  const shown = maxPrice === null ? items : items.filter((v) => v.priceFrom !== null && v.priceFrom <= maxPrice);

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
  if (shown.length === 0 && !hasMore) {
    const searching = Boolean(filters.q || filters.city || filters.guests || filters.date || maxPrice !== null);
    return (
      <Empty title={searching ? "No venues match" : "No venues yet"}>
        <p>{searching ? "Try another date, city, guest count or budget." : "Function halls and banquet halls on Ruxstar show up here as soon as they open for bookings."}</p>
      </Empty>
    );
  }
  return (
    <>
      <ul className={styles.grid}>
        {shown.map((venue, i) => (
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
 * matches venue and business names. The budget filter works on the lowest session price.
 */
export default function VenueResults({ q }: { q: string }) {
  const dateId = useId();
  const [cityText, setCityText] = useState("");
  const [city, setCity] = useState("");
  const [guests, setGuests] = useState("");
  const [date, setDate] = useState("");
  const [price, setPrice] = useState("");
  const [today] = useState(() => istToday());

  useEffect(() => {
    const t = setTimeout(() => setCity(cityText.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [cityText]);

  const filters: VenueFilters = {
    ...(q ? { q: q.slice(0, 60) } : {}),
    ...(city.length >= 2 ? { city: city.slice(0, 60) } : {}),
    ...(guests ? { guests: Number(guests) } : {}),
    ...(date && date >= today ? { date } : {}),
  };
  return (
    <>
      <FilterRow label="Function hall filters">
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
      </FilterRow>
      <Cards key={`${filters.q ?? ""}|${filters.city ?? ""}|${guests}|${filters.date ?? ""}`} filters={filters} maxPrice={price ? Number(price) * 100 : null} />
    </>
  );
}
