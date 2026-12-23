"use client";

import { useEffect, useState } from "react";
import { CommunityRow } from "@/components/communities/CommunityRow";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Icon, Segmented, Skeleton } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { COMMUNITY_NAME_MAX, findCommunities, type CommunityKind } from "@/lib/api/communities";
import social from "@/components/social/social.module.css";

const DEBOUNCE_MS = 300;

type Filter = CommunityKind | "all";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "general", label: "Communities" },
  { value: "college", label: "Colleges" },
  { value: "club", label: "Clubs" },
];

const NOTHING: Record<Filter, { title: string; line: string }> = {
  all: { title: "No communities yet", line: "Start one and you become its admin." },
  general: { title: "No communities yet", line: "Start one and you become its admin." },
  college: { title: "No colleges yet", line: "A college shows up here once Ruxstar verifies it." },
  club: { title: "No clubs yet", line: "Clubs start inside a college’s community." },
};

function Results({ term, filter }: { term: string; filter: Filter }) {
  const pages = usePages((cursor) => findCommunities(term, filter === "all" ? null : filter, cursor));
  const { items, loading, loadingMore, hasMore, error, more, reload } = pages;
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
      <Empty title={term ? `Nothing starts with “${term}”` : NOTHING[filter].title}>
        <p>{NOTHING[filter].line}</p>
      </Empty>
    );
  }
  return (
    <ul className={social.rows}>
      {items.map((c) => (
        <CommunityRow key={c.id} community={c} />
      ))}
      {hasMore && <li ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={68} radius={14} />}
    </ul>
  );
}

/** Public communities, colleges and clubs by the start of their name, newest first; all of them before typing. */
export function FindCommunitiesScreen({ initialKind }: { initialKind: CommunityKind | null }) {
  const me = useMe();
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState<Filter>(initialKind ?? "all");

  useEffect(() => {
    const next = query.trim();
    const timer = setTimeout(() => setTerm(next), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const pick = (next: Filter) => {
    setFilter(next);
    window.history.replaceState(null, "", next === "all" ? "/communities" : `/communities?kind=${next}`);
  };

  return (
    <div className={social.column}>
      <div className={social.headRow}>
        <h1 className={social.title}>Communities</h1>
        <ButtonLink href={me ? "/communities/new" : "/signin?next=%2Fcommunities%2Fnew"} variant="secondary" icon={<Icon name="plus" size={18} />}>
          New community
        </ButtonLink>
      </div>
      <label className={social.searchBox}>
        <Icon name="search" size={20} />
        <input
          className={social.searchInput}
          type="search"
          value={query}
          maxLength={COMMUNITY_NAME_MAX}
          placeholder="Search by name"
          aria-label="Search by name"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <Segmented label="Show" options={FILTERS} value={filter} onChange={pick} />
      <Results key={`${filter}:${term}`} term={term} filter={filter} />
    </div>
  );
}
