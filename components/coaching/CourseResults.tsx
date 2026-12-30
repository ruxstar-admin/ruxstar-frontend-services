"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { NoMatches, type ResultsProps } from "@/components/discover/NoMatches";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { ShopCardSkeleton } from "@/components/shop/ShopCard";
import { formError } from "@/lib/api/account";
import type { Point } from "@/lib/api/gym";
import { listCourses, type CourseCategory, type CourseFilters } from "@/lib/api/coaching";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/coaching";
import { CourseCard } from "./CourseCard";
import social from "@/components/social/social.module.css";
import { useKept } from "@/lib/kept";
import styles from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";

type Where = "any" | "online" | "offline";
const WHERE: { value: Where; label: string }[] = [
  { value: "any", label: "Online & in person" },
  { value: "online", label: "Online" },
  { value: "offline", label: "In person" },
];

const DAYS = [
  { value: "", label: "Any day" },
  { value: "weekend", label: "Weekend classes" },
] as const;
/** Kilometres around you; the API allows 1 to 50. */
const RADII = ["3", "5", "10", "25"] as const;
type Near = "" | (typeof RADII)[number];

function Cards({ filters, onClear }: { filters: CourseFilters; onClear: () => void }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => listCourses(filters, cursor), undefined, `coaching|${JSON.stringify(filters)}`);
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
        title={filters.lat !== undefined ? "No classes that close" : "No courses match"}
        none={{
          title: "No courses yet",
          text: "Tuition, music, dance and more on Ruxstar show up here as soon as institutes open their batches.",
        }}
        narrowed={Boolean(filters.q || filters.category || filters.online !== undefined || filters.weekend || filters.lat !== undefined)}
        city={filters.city}
        onClear={onClear}
      >
        {filters.lat !== undefined ? `Nothing within ${filters.radiusKm} km. Try a wider distance.` : "Try another subject, name or way to learn."}
      </NoMatches>
    );
  }
  return (
    <>
      <ul className={styles.grid}>
        {items.map((course, i) => (
          <li key={course.id}>
            <CourseCard course={course} index={i} eager={i < 3} />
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

/** Courses taking students, newest first, for Discover: filter by subject and online or in person; the search box matches titles and institutes. Same as the app. */
export default function CourseResults({ q, city, onClear }: ResultsProps) {
  const [category, setCategory] = useKept<CourseCategory | "">("coaching.category", "");
  const [where, setWhere] = useKept<Where>("coaching.where", "any");
  const [days, setDays] = useKept<(typeof DAYS)[number]["value"]>("coaching.days", "");
  const [near, setNear] = useState<Near>("");
  const [point, setPoint] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const pickNear = (next: Near) => {
    setProblem(null);
    setNear(next);
    if (!next || point) return;
    if (!("geolocation" in navigator)) {
      setProblem("This browser can’t share where you are. Choose your city at the top instead.");
      setNear("");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPoint({
          lat: Math.round(p.coords.latitude * 1e4) / 1e4,
          lng: Math.round(p.coords.longitude * 1e4) / 1e4,
        });
        setLocating(false);
      },
      () => {
        setProblem("Couldn’t get your location. Allow location for this site, or choose your city at the top.");
        setNear("");
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  };

  const around = near && point ? { lat: point.lat, lng: point.lng, radiusKm: Number(near) } : null;
  const filters: CourseFilters = {
    ...(!around && city ? { city } : {}),
    ...(days ? { weekend: true } : {}),
    ...(around ?? {}),
    ...(q ? { q } : {}),
    ...(category ? { category } : {}),
    ...(where === "any" ? {} : { online: where === "online" }),
  };
  return (
    <>
      <FilterRow label="Course filters">
        <FilterSelect label="Near me" value={near} onChange={pickNear} options={[{ value: "" as Near, label: "Anywhere" }, ...RADII.map((r) => ({ value: r, label: `Within ${r} km` }))]} />
        <FilterSelect label="Class days" value={days} onChange={setDays} options={DAYS} />
        <FilterSelect label="In person or online" value={where} onChange={setWhere} options={WHERE} />
        <FilterSelect label="Subject" value={category} onChange={setCategory} options={[{ value: "", label: "All subjects" }, ...CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))]} />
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
        <Cards
          key={JSON.stringify(filters)}
          filters={filters}
          onClear={() => {
            setCategory("");
            setWhere("any");
            setDays("");
            setNear("");
            onClear();
          }}
        />
      )}
    </>
  );
}
