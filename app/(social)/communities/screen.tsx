"use client";

import { useEffect, useState } from "react";
import { CommunityRow } from "@/components/communities/CommunityRow";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Icon, Skeleton } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { COMMUNITY_NAME_MAX, findCommunities } from "@/lib/api/communities";
import social from "@/components/social/social.module.css";

const DEBOUNCE_MS = 300;

function Results({ term }: { term: string }) {
  const pages = usePages((cursor) => findCommunities(term, cursor));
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
      <Empty title={term ? `No communities start with “${term}”` : "No communities yet"}>
        <p>Start one and you become its admin.</p>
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

/** Public communities by the start of their name, newest first; all of them before typing. */
export function FindCommunitiesScreen() {
  const me = useMe();
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");

  useEffect(() => {
    const next = query.trim();
    const timer = setTimeout(() => setTerm(next), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className={social.column}>
      <div className={social.headRow}>
        <h1 className={social.title}>Communities</h1>
        <ButtonLink href={me ? "/communities/new" : "/signin?next=%2Fcommunities%2Fnew"} variant="secondary" icon={<Icon name="plus" size={18} />}>
          Start one
        </ButtonLink>
      </div>
      <label className={social.searchBox}>
        <Icon name="search" size={20} />
        <input
          className={social.searchInput}
          type="search"
          value={query}
          maxLength={COMMUNITY_NAME_MAX}
          placeholder="Search communities by name"
          aria-label="Search communities by name"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <Results key={term} term={term} />
    </div>
  );
}
