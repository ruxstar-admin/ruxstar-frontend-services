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
import { consoleGyms, type ConsoleGym, type GymStatus } from "@/lib/api/gym";
import { GYM_STATUS, priceFromText } from "@/lib/gym";

type Status = GymStatus | "all";
type Filter = { status?: GymStatus; q?: string };

const STATUSES: { value: Status; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "draft", label: "Drafts" },
  { value: "suspended", label: "Suspended" },
];

function Results({ filter }: { filter: Filter }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => consoleGyms(filter, cursor), [filter]);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<ConsoleGym>(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={5} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) {
    return <p className={styles.empty}>{filter.q ? "No gym matches that. Try another word from the gym’s or the business’s name." : "Gyms businesses add show up here."}</p>;
  }

  return (
    <ul className={styles.list}>
      {items.map((g) => {
        const status = GYM_STATUS[g.status];
        return (
          <li key={g.id} className={styles.item}>
            <Link href={`/admin/gyms/${g.id}`} className={styles.row}>
              <Avatar name={g.name} url={g.photo?.url ?? null} size={44} />
              <span className={styles.whoRow}>
                <span className={styles.name}>{g.name}</span>
                <span className={`${styles.muted} ${styles.line}`}>{[g.business.name, g.city, g.womenOnly ? "Women only" : null, priceFromText(g)].filter(Boolean).join(" · ")}</span>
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

/** Every gym, newest first, searchable by name and filtered by status. */
export function ConsoleGymsScreen() {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useStatusParam<GymStatus>(STATUSES);

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const filter: Filter = { ...(q ? { q } : {}), ...(status === "all" ? {} : { status }) };

  return (
    <Needs need="businesses.view">
      <div className={styles.page}>
        <h1 className={styles.title}>Gyms</h1>
        <div className={styles.toolbar}>
          <Input label="Find a gym" placeholder="Gym or business name" type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={60} autoComplete="off" />
          <Segmented label="Status" options={STATUSES} value={status} onChange={setStatus} />
        </div>
        <Results key={`${status}:${q}`} filter={filter} />
      </div>
    </Needs>
  );
}
