"use client";

import { useCallback, useEffect, useState } from "react";
import { InstitutionRow } from "@/components/institutions/InstitutionRow";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Icon, Segmented, Skeleton } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { listInstitutions, type InstitutionFilters, type InstitutionType } from "@/lib/api/institutions";
import { CITY_MAX, NAME_MAX, TYPE_LABEL, TYPES } from "@/lib/institutions";
import social from "@/components/social/social.module.css";

const DEBOUNCE_MS = 300;

type Kind = InstitutionType | "all";
const KINDS: { value: Kind; label: string }[] = [{ value: "all", label: "All" }, ...TYPES.map((t) => ({ value: t, label: t === "coaching" ? "Coaching" : TYPE_LABEL[t] }))];

function Results({ filters }: { filters: InstitutionFilters }) {
  const load = useCallback((cursor?: string) => listInstitutions(filters, cursor), [filters]);
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  if (loading) {
    return (
      <div aria-busy>
        <Skeleton height={68} radius={14} />
        <Skeleton height={68} radius={14} />
        <Skeleton height={68} radius={14} />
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
      <Empty title={filters.q || filters.city ? "No institutions match that" : "No institutions yet"}>
        <p>Speak for a college, school or coaching institute? Register it and Ruxstar checks it.</p>
      </Empty>
    );
  }
  return (
    <ul className={social.rows}>
      {items.map((i) => (
        <InstitutionRow key={i.id} institution={i} />
      ))}
      {hasMore && <li ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={68} radius={14} />}
    </ul>
  );
}

/** Verified institutions by the start of their name, city and kind, newest first. */
export function FindInstitutionsScreen() {
  const me = useMe();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [typed, setTyped] = useState({ q: "", city: "" });

  useEffect(() => {
    const timer = setTimeout(() => setTyped({ q: name.trim(), city: city.trim() }), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [name, city]);

  const filters: InstitutionFilters = { ...(typed.q ? { q: typed.q } : {}), ...(typed.city ? { city: typed.city } : {}), ...(kind === "all" ? {} : { type: kind }) };

  return (
    <div className={social.column}>
      <div className={social.headRow}>
        <h1 className={social.title}>Institutions</h1>
        {me && (
          <ButtonLink href="/institutions/mine" variant="secondary" icon={<Icon name="school" size={18} />}>
            Yours
          </ButtonLink>
        )}
        <ButtonLink href={me ? "/institutions/new" : "/signin?next=%2Finstitutions%2Fnew"} variant="secondary" icon={<Icon name="plus" size={18} />}>
          Register one
        </ButtonLink>
      </div>
      <p className={social.subtitle}>Colleges, schools and coaching institutes checked by Ruxstar. Join yours to get into its clubs.</p>
      <label className={social.searchBox}>
        <Icon name="search" size={20} />
        <input
          className={social.searchInput}
          type="search"
          value={name}
          maxLength={NAME_MAX}
          placeholder="Search by name"
          aria-label="Search institutions by name"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className={social.searchBox}>
        <Icon name="map-pin" size={20} />
        <input
          className={social.searchInput}
          type="search"
          value={city}
          maxLength={CITY_MAX}
          placeholder="City"
          aria-label="City"
          onChange={(e) => setCity(e.target.value)}
        />
      </label>
      <Segmented label="Kind" options={KINDS} value={kind} onChange={setKind} />
      <Results key={JSON.stringify(filters)} filters={filters} />
    </div>
  );
}
