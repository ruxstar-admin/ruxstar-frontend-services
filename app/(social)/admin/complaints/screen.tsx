"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Needs, useCan } from "@/components/admin/AdminFrame";
import { Failed, MoreFailed, Rows, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Segmented, Skeleton, Tag } from "@/components/ui";
import { consoleComplaints, type ComplaintStatus } from "@/lib/api/stays";
import { TOPIC_LABEL } from "@/lib/complaints";
import { momentText } from "@/lib/stays";

const STATUSES = [
  { value: "open", label: "Waiting" },
  { value: "resolved", label: "Answered" },
] as const;

function Results({ status, propertyId }: { status: ComplaintStatus; propertyId?: string }) {
  const onSignedOut = useOnSignedOut();
  const canProperty = useCan("businesses.view");
  const canUser = useCan("users.view");
  const load = useCallback((cursor?: string) => consoleComplaints(status, propertyId, cursor), [status, propertyId]);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={4} height={110} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>{status === "open" ? "No complaints waiting for an answer." : "Nothing answered yet."}</p>;

  return (
    <ul className={styles.list}>
      {items.map((c) => (
        <li key={c.id} className={styles.item}>
          <div className={styles.row}>
            <span className={styles.whoRow}>
              <span className={styles.name}>{`${TOPIC_LABEL[c.topic]} · ${c.property.name}`}</span>
              <span className={`${styles.muted} ${styles.line}`}>{`${c.tenant.name} · ${c.room} · #${c.orderNo} · ${momentText(c.at)}`}</span>
            </span>
            <span className={styles.tags}>
              <Tag tone={c.status === "open" ? "warning" : "success"}>{c.status === "open" ? "Waiting" : "Answered"}</Tag>
            </span>
          </div>
          <div className={styles.detail}>
            <p className={styles.text}>{`“${c.text}”`}</p>
            {c.reply && <p className={styles.text}>{`Property: ${c.reply}${c.resolvedAt ? ` · ${momentText(c.resolvedAt)}` : ""}`}</p>}
            <div className={styles.actions}>
              {canProperty && (
                <Link className={styles.muted} href={`/admin/properties/${c.property.id}`}>
                  Open the property
                </Link>
              )}
              {canUser && (
                <Link className={styles.muted} href={`/admin/users/${c.tenant.id}`}>
                  Open the tenant
                </Link>
              )}
            </div>
          </div>
        </li>
      ))}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={110} radius={14} />}
    </ul>
  );
}

/** Problems tenants reported while living at a PG or hostel. The property answers; staff only watch. */
export function ComplaintsScreen({ propertyId }: { propertyId?: string }) {
  const [status, setStatus] = useState<ComplaintStatus>("open");
  return (
    <Needs need="orders.view">
      <div className={styles.page}>
        <h1 className={styles.title}>Hostel complaints</h1>
        <p className={styles.muted}>What tenants report while they live there, like no water. The property answers them.</p>
        {propertyId && (
          <Link className={styles.muted} href="/admin/complaints">
            Showing one property. Show all
          </Link>
        )}
        <Segmented label="Status" options={STATUSES} value={status} onChange={setStatus} />
        <Results key={`${status}-${propertyId ?? ""}`} status={status} propertyId={propertyId} />
      </div>
    </Needs>
  );
}
