"use client";

import { useCallback, useEffect, useState } from "react";
import { Needs } from "@/components/admin/AdminFrame";
import { Failed, MoreFailed, Rows, styles } from "@/components/admin/parts";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Icon, Segmented, Skeleton, Tag } from "@/components/ui";
import { consoleReps, type ConsoleRep, type RepStatus } from "@/lib/api/institutions";
import { REP_LABEL } from "@/lib/institutions";
import { ago, exact } from "@/lib/time";
import { RepDetail } from "./rep";

const TABS: { value: RepStatus; label: string }[] = [
  { value: "pending", label: "To check" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Turned down" },
  { value: "revoked", label: "Access taken away" },
];

function Queue({ status }: { status: RepStatus }) {
  const onSignedOut = useOnSignedOut();
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback((cursor?: string) => consoleReps(status, cursor), [status]);
  const { items, setItems, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<ConsoleRep>(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={4} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>{status === "pending" ? "No one waiting. People who ask to represent an institution show up here." : "No one here."}</p>;

  return (
    <ul className={styles.list}>
      {items.map((r) => {
        const expanded = open === r.id;
        const tag = REP_LABEL[r.status];
        return (
          <li key={r.id} className={styles.item} data-open={expanded || undefined}>
            <button type="button" className={styles.row} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : r.id)}>
              <Avatar name={r.user.name} url={r.user.avatarUrl} size={44} />
              <span className={styles.whoRow}>
                <span className={styles.name}>{r.user.name}</span>
                <span className={`${styles.muted} ${styles.line}`}>{`${r.designation} · ${r.institution.name}`}</span>
              </span>
              {status !== "pending" && <Tag tone={tag.tone}>{tag.label}</Tag>}
              <time className={styles.time} dateTime={r.createdAt} title={exact(r.createdAt)}>
                {ago(r.createdAt)}
              </time>
              <Icon name="chevron-down" size={20} className={styles.chevron} />
            </button>
            {expanded && (
              <RepDetail
                rep={r}
                showInstitution
                onChanged={(next) => {
                  setOpen(null);
                  setItems((list) => (next.status === status ? list.map((x) => (x.id === next.id ? next : x)) : list.filter((x) => x.id !== next.id)));
                }}
              />
            )}
          </li>
        );
      })}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </ul>
  );
}

/** People asking to represent an institution, with their proof, and past decisions by status. */
export function InstitutionRepsScreen() {
  const [status, setStatus] = useState<RepStatus>("pending");
  return (
    <Needs need="institutions.view">
      <div className={styles.page}>
        <div className={styles.head}>
          <h1 className={styles.title}>Representatives</h1>
          <Segmented label="Show" options={TABS} value={status} onChange={setStatus} />
        </div>
        <p className={styles.muted}>Check each person works at the institution. Verified representatives manage its page, students, clubs and bank account.</p>
        <Queue key={status} status={status} />
      </div>
    </Needs>
  );
}
