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
import { consolePlaces, type ApptModule, type ConsolePlace, type PlaceStatus } from "@/lib/api/appointments";
import { capital, PLACE_STATUS, priceFromText, WORDS } from "@/lib/appointments";

type Status = PlaceStatus | "all";
type Filter = { status?: PlaceStatus; q?: string };

const STATUSES: { value: Status; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "draft", label: "Drafts" },
  { value: "removed", label: "Taken down" },
];

function Results({ module, filter }: { module: ApptModule; filter: Filter }) {
  const words = WORDS[module];
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => consolePlaces(module, filter, cursor), [module, filter]);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<ConsolePlace>(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={5} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) {
    return (
      <p className={styles.empty}>
        {filter.q ? `No ${words.place} matches that. Try another word from the ${words.place}’s or the business’s name.` : `${capital(words.places)} businesses add show up here.`}
      </p>
    );
  }

  return (
    <ul className={styles.list}>
      {items.map((p) => {
        const status = PLACE_STATUS[p.status];
        return (
          <li key={p.id} className={styles.item}>
            <Link href={`/admin${words.path}/${p.id}`} className={styles.row}>
              <Avatar name={p.name} url={p.photo?.url ?? null} size={44} />
              <span className={styles.whoRow}>
                <span className={styles.name}>{p.name}</span>
                <span className={`${styles.muted} ${styles.line}`}>
                  {`${p.business.name} · ${p.city} · ${p.staff} ${p.staff === 1 ? words.staff : words.staffs} · ${priceFromText(p.priceFrom)}`}
                </span>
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

/** Every salon or clinic, newest first, searchable by name and filtered by status. */
export function ConsolePlacesScreen({ module }: { module: ApptModule }) {
  const words = WORDS[module];
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useStatusParam<PlaceStatus>(STATUSES);

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const filter: Filter = { ...(q ? { q } : {}), ...(status === "all" ? {} : { status }) };

  return (
    <Needs need="businesses.view">
      <div className={styles.page}>
        <h1 className={styles.title}>{capital(words.places)}</h1>
        <div className={styles.toolbar}>
          <Input
            label={`Find a ${words.place}`}
            placeholder={`${capital(words.place)} or business name`}
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={60}
            autoComplete="off"
          />
          <Segmented label="Status" options={STATUSES} value={status} onChange={setStatus} />
        </div>
        <Results key={`${status}:${q}`} module={module} filter={filter} />
      </div>
    </Needs>
  );
}
