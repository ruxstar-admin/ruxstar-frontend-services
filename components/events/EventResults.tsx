"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink, Icon } from "@/components/ui";
import type { ResultsProps } from "@/components/discover/NoMatches";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { ShopCardSkeleton } from "@/components/shop/ShopCard";
import { formError } from "@/lib/api/account";
import { eventColleges, listEvents, type EventFilters, type EventKind } from "@/lib/api/events";
import { istToday, KIND_LABEL, KINDS, WHEN_LABEL, whenRange, type When } from "@/lib/events";
import { useLoad } from "@/components/vendor/use-load";
import { EventAlerts } from "./EventAlerts";
import { EventCard } from "./EventCard";
import social from "@/components/social/social.module.css";
import { useKept } from "@/lib/kept";
import styles from "@/components/shop/shop.module.css";

function CreateEvent() {
  return (
    <ButtonLink href="/events/new" variant="secondary" icon={<Icon name="plus" size={16} />}>
      Create event
    </ButtonLink>
  );
}

function Cards({ filters, onReset }: { filters: EventFilters; onReset: () => void }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => listEvents(filters, cursor), undefined, `events|${JSON.stringify(filters)}`);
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
    const filtered = Object.keys(filters).some((k) => k !== "city");
    return (
      <>
        <Empty title={filtered ? "No events match" : filters.city ? `No events in ${filters.city} yet` : "No events coming up"}>
          <p>
            {filtered
              ? "Try fewer filters or another name, or get told when something new is on."
              : "Concerts, matches and meetups on Ruxstar show up here as soon as they go on sale."}
          </p>
          <div className={styles.filterRow}>
            {filtered && (
              <Button icon={<Icon name="refresh" size={16} />} onClick={onReset}>
                Clear filters
              </Button>
            )}
            <CreateEvent />
          </div>
        </Empty>
        <EventAlerts />
      </>
    );
  }
  return (
    <>
      <ul className={styles.grid}>
        {items.map((event, i) => (
          <li key={event.id}>
            <EventCard event={event} index={i} eager={i < 3} />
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

/** What's on, soonest first, for Discover: filter by kind, date, college and price; the search box matches titles, organisers and cities. Same as the app. */
export default function EventResults({ q, city, onClear }: ResultsProps) {
  const [kind, setKind] = useKept<EventKind | "">("events.kind", "");
  const [when, setWhen] = useKept<When>("events.when", "any");
  const [day, setDay] = useKept("events.day", "");
  const [college, setCollege] = useKept("events.college", "");
  const [price, setPrice] = useKept<"" | "free" | "paid">("events.price", "");
  const { data: colleges } = useLoad(() => eventColleges());
  const filters: EventFilters = {
    ...(q ? { q } : {}),
    ...(city ? { city } : {}),
    ...(kind ? { kind } : {}),
    ...whenRange(when, day),
    ...(college ? { institutionId: college } : {}),
    ...(price ? { price } : {}),
  };
  const picked = Boolean(kind || when !== "any" || college || price);
  const reset = () => {
    setKind("");
    setWhen("any");
    setDay("");
    setCollege("");
    setPrice("");
  };
  return (
    <>
      <FilterRow label="Event filters">
        <FilterSelect label="Kind of event" value={kind} onChange={setKind} options={[{ value: "", label: "All events" }, ...KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))]} />
        <FilterSelect label="When" value={when} onChange={setWhen} options={(Object.keys(WHEN_LABEL) as When[]).map((w) => ({ value: w, label: WHEN_LABEL[w] }))} />
        {when === "day" && (
          <div className={styles.filter}>
            <label className={styles.filterLabel} htmlFor="event-day">
              Day
            </label>
            <input id="event-day" type="date" className={styles.filterControl} min={istToday()} value={day} onChange={(e) => setDay(e.target.value)} />
          </div>
        )}
        {!!colleges?.length && (
          <FilterSelect label="College" value={college} onChange={setCollege} options={[{ value: "", label: "All colleges" }, ...colleges.map((c) => ({ value: c.id, label: c.name }))]} />
        )}
        <FilterSelect
          label="Price"
          value={price}
          onChange={setPrice}
          options={[
            { value: "", label: "Free and paid" },
            { value: "free", label: "Free" },
            { value: "paid", label: "Paid" },
          ]}
        />
        {picked && (
          <button type="button" className={`${styles.mutedLink} ${styles.clear}`} onClick={reset}>
            Clear filters
          </button>
        )}
        <CreateEvent />
      </FilterRow>
      <Cards key={JSON.stringify(filters)} filters={filters} onReset={() => {
          reset();
          onClear();
        }}
      />
    </>
  );
}
