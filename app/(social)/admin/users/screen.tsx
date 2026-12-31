"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Needs } from "@/components/admin/AdminFrame";
import { MoreFilters, peopleFilter } from "@/components/admin/MoreFilters";
import { Failed, MoreFailed, Rows, styles } from "@/components/admin/parts";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Icon, Input, Segmented, Skeleton, Tag } from "@/components/ui";
import { findUsers, type PeopleFilter, type UserRow, type UserStatus } from "@/lib/api/admin";
import { ago, exact } from "@/lib/time";
import { RoleTags, StatusTag } from "./tags";

type Filter = UserStatus | "all";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "locked", label: "On hold" },
  { value: "deleted", label: "Deleted" },
];

function Results({ q, filter, extra }: { q: string; filter: Filter; extra: PeopleFilter }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback(
    (cursor?: string) => findUsers(q, filter === "all" ? undefined : filter, cursor, extra),
    [q, filter, extra],
  );
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<UserRow>(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={5} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>{q || Object.keys(extra).length ? "Nobody matches that." : "No accounts here."}</p>;

  return (
    <ul className={styles.list}>
      {items.map((u) => (
        <li key={u.id} className={styles.item}>
          <Link href={`/admin/users/${u.id}`} className={styles.row}>
            <Avatar name={u.name || u.username} url={u.avatarUrl} size={44} />
            <span className={styles.whoRow}>
              <span className={styles.name}>{u.name || "No name"}</span>
              <span className={`${styles.muted} ${styles.line}`}>
                @{u.username} · {u.phone}
              </span>
            </span>
            <span className={styles.tags}>
              <RoleTags roles={u.roles} />
              {u.kyc.base === "approved" && <Tag tone="success">Verified</Tag>}
              {u.status !== "active" && <StatusTag status={u.status} />}
            </span>
            <time className={styles.time} dateTime={u.createdAt} title={`Joined ${exact(u.createdAt)}`}>
              {ago(u.createdAt)}
            </time>
            <Icon name="chevron-right" size={20} className={styles.chevron} />
          </Link>
        </li>
      ))}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </ul>
  );
}

const JOINED = [
  { value: "", label: "Any time" },
  { value: "today", label: "Joined today" },
  { value: "week", label: "Joined this week" },
] as const;

export function UsersScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const statusParam = params.get("status");
  const filter: Filter = FILTERS.some((item) => item.value === statusParam) ? (statusParam as Filter) : "all";
  const verified = params.get("verified") === "1";
  const joinedParam = params.get("joined");
  const joined = joinedParam === "today" || joinedParam === "week" ? joinedParam : undefined;
  const query = params.toString();
  const extra = useMemo<PeopleFilter>(
    () => ({ ...peopleFilter(new URLSearchParams(query)), ...(verified ? { verified: true } : {}), ...(joined ? { joined } : {}) }),
    [query, verified, joined],
  );
  const setQuery = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const to = next.toString();
    router.replace(to ? `${pathname}?${to}` : pathname, { scroll: false });
  };

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  return (
    <Needs need="users.view">
      <div className={styles.page}>
        <h1 className={styles.title}>People</h1>
        <div className={styles.toolbar}>
          <Input
            label="Find someone"
            placeholder="Phone, @username, name, email, card number or id"
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={80}
            autoComplete="off"
          />
          <Segmented label="Status" options={FILTERS} value={filter} onChange={(value) => setQuery({ status: value === "all" ? "" : value })} />
          <Segmented
            label="Verified"
            options={[
              { value: "", label: "Anyone" },
              { value: "1", label: "Verified" },
            ]}
            value={verified ? "1" : ""}
            onChange={(value) => setQuery({ verified: value })}
          />
          <Segmented label="Joined" options={JOINED} value={joined ?? ""} onChange={(value) => setQuery({ joined: value, from: "", to: "" })} />
        </div>
        <MoreFilters list="people" params={params} onChange={setQuery} />
        <Results key={`${query}:${q}`} q={q} filter={filter} extra={extra} />
      </div>
    </Needs>
  );
}
