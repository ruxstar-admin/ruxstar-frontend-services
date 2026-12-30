"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Needs } from "@/components/admin/AdminFrame";
import { Failed, MoreFailed, Rows, styles } from "@/components/admin/parts";
import { useStatusParam } from "@/components/admin/use-status";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Icon, Input, Segmented, Skeleton, Tag } from "@/components/ui";
import { consoleVenues, type ConsoleVenue, type VenueStatus } from "@/lib/api/halls";
import { plural, priceFromText, VENUE_STATUS } from "@/lib/halls";

type Status = VenueStatus | "all";
type Filter = { status?: VenueStatus; q?: string };

const STATUSES: { value: Status; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "draft", label: "Drafts" },
  { value: "removed", label: "Taken down" },
];

function Results({ filter }: { filter: Filter }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => consoleVenues(filter, cursor), [filter]);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<ConsoleVenue>(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={5} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) {
    return <p className={styles.empty}>{filter.q ? "No venue matches that. Try another word from the venue’s or the business’s name." : "Function halls businesses add show up here."}</p>;
  }

  return (
    <ul className={styles.list}>
      {items.map((v) => {
        const status = VENUE_STATUS[v.status];
        return (
          <li key={v.id} className={styles.item}>
            <Link href={`/admin/halls/${v.id}`} className={styles.row}>
              <Avatar name={v.name} url={v.photo?.url ?? null} size={44} />
              <span className={styles.whoRow}>
                <span className={styles.name}>{v.name}</span>
                <span className={`${styles.muted} ${styles.line}`}>{`${v.business.name} · ${v.city} · ${plural(v.halls, "hall")} · ${priceFromText(v.priceFrom)}`}</span>
              </span>
              <span className={styles.tags}>
                <Tag tone={status.tone}>{status.label}</Tag>
              </span>
              <Icon name="chevron-right" size={20} className={styles.chevron} />
            </Link>
          </li>
        );
      })}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </ul>
  );
}

/** Every function hall venue, newest first, searchable by name and filtered by status. */
export function ConsoleVenuesScreen() {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useStatusParam<VenueStatus>(STATUSES);

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const filter: Filter = { ...(q ? { q } : {}), ...(status === "all" ? {} : { status }) };

  return (
    <Needs need="businesses.view">
      <div className={styles.page}>
        <h1 className={styles.title}>Function halls</h1>
        <div className={styles.toolbar}>
          <Input
            label="Find a venue"
            placeholder="Venue or business name"
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={60}
            autoComplete="off"
          />
          <Segmented label="Status" options={STATUSES} value={status} onChange={setStatus} />
        </div>
        <Results key={`${status}:${q}`} filter={filter} />
      </div>
    </Needs>
  );
}
