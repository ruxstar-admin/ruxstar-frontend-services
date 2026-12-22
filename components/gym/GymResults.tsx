"use client";

import { useEffect, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { ShopCardSkeleton } from "@/components/shop/ShopCard";
import { formError } from "@/lib/api/account";
import { listGyms, type Facility, type GymFilters, type Point } from "@/lib/api/gym";
import { FACILITIES, FACILITY_LABEL } from "@/lib/gym";
import { GymCard } from "./GymCard";
import social from "@/components/social/social.module.css";
import styles from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";

const DEBOUNCE_MS = 300;
/** Kilometres around you; the API allows 1 to 50. */
const RADII = ["3", "5", "10", "25"] as const;
type Near = "" | (typeof RADII)[number];

function Cards({ filters }: { filters: GymFilters }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => listGyms(filters, cursor));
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
    const searching = Boolean(filters.q || filters.city || filters.facility || filters.womenOnly);
    return (
      <Empty title={filters.lat !== undefined ? "No gyms that close" : searching ? "No gyms match" : "No gyms yet"}>
        <p>
          {filters.lat !== undefined
            ? `Nothing within ${filters.radiusKm} km. Try a wider distance, or search by city.`
            : searching
              ? "Try another city, facility or word."
              : "Gyms and fitness centres on Ruxstar show up here as soon as they open for members."}
        </p>
      </Empty>
    );
  }
  return (
    <>
      <ul className={styles.grid}>
        {items.map((gym, i) => (
          <li key={gym.id}>
            <GymCard gym={gym} index={i} eager={i < 3} />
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
 * Gyms taking members, for Discover: filter by city, a facility and women-only; the search box matches gym and business
 * names. Near me asks the browser where you are and lists gyms around you, nearest first, instead of by city.
 */
export default function GymResults({ q }: { q: string }) {
  const [cityText, setCityText] = useState("");
  const [city, setCity] = useState("");
  const [facility, setFacility] = useState<"" | Facility>("");
  const [women, setWomen] = useState<"" | "women">("");
  const [near, setNear] = useState<Near>("");
  const [point, setPoint] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setCity(cityText.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [cityText]);

  const pickNear = (next: Near) => {
    setProblem(null);
    setNear(next);
    if (!next || point) return;
    if (!("geolocation" in navigator)) {
      setProblem("This browser can’t share where you are. Search by city instead.");
      setNear("");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPoint({ lat: Math.round(p.coords.latitude * 1e4) / 1e4, lng: Math.round(p.coords.longitude * 1e4) / 1e4 });
        setLocating(false);
      },
      () => {
        setProblem("Couldn’t get your location. Allow location for this site, or search by city.");
        setNear("");
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  };

  const around = near && point ? { lat: point.lat, lng: point.lng, radiusKm: Number(near) } : null;
  const filters: GymFilters = {
    ...(q ? { q: q.slice(0, 60) } : {}),
    ...(!around && city.length >= 2 ? { city: city.slice(0, 60) } : {}),
    ...(facility ? { facility } : {}),
    ...(women ? { womenOnly: true } : {}),
    ...(around ?? {}),
  };
  return (
    <>
      <FilterRow label="Gym filters">
        {!near && (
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
        )}
        <FilterSelect
          label="Near me"
          value={near}
          onChange={pickNear}
          options={[{ value: "" as Near, label: "Anywhere" }, ...RADII.map((r) => ({ value: r, label: `Within ${r} km` }))]}
        />
        <FilterSelect
          label="Facility"
          value={facility}
          onChange={setFacility}
          options={[{ value: "" as const, label: "Any facility" }, ...FACILITIES.map((f) => ({ value: f, label: FACILITY_LABEL[f] }))]}
        />
        <FilterSelect
          label="For"
          value={women}
          onChange={setWomen}
          options={[
            { value: "" as const, label: "Everyone" },
            { value: "women" as const, label: "Women only" },
          ]}
        />
      </FilterRow>
      {problem && (
        <p className={order.error} role="alert">
          {problem}
        </p>
      )}
      {near && !point ? (
        <div className={styles.grid} aria-busy={locating}>
          <ShopCardSkeleton />
          <ShopCardSkeleton />
        </div>
      ) : (
        <Cards key={JSON.stringify(filters)} filters={filters} />
      )}
    </>
  );
}
