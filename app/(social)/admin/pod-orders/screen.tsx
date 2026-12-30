"use client";

import { useCallback, useEffect } from "react";
import { Needs } from "@/components/admin/AdminFrame";
import { Failed, MoreFailed, Rows, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Skeleton } from "@/components/ui";
import { podOrders, type PodOrderRow } from "@/lib/api/admin";
import { ago, exact } from "@/lib/time";

const TITLE = { today: "Print orders today", week: "Print orders this week", open: "Print orders under way" } as const;

function Results({ when }: { when?: "today" | "week" | "open" }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => podOrders(when, cursor), [when]);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<PodOrderRow>(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={5} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>{when === "open" ? "Nothing under way." : "No print orders in this period."}</p>;

  return (
    <ul className={styles.list}>
      {items.map((order) => (
        <li key={order.id} className={styles.item}>
          <div className={styles.row}>
            <span className={styles.whoRow}>
              <span className={styles.name}>{`#${order.orderNo}`}</span>
              <span className={`${styles.muted} ${styles.line}`}>{order.status.replaceAll("_", " ")}</span>
            </span>
            <time className={styles.time} dateTime={order.createdAt} title={exact(order.createdAt)}>
              {ago(order.createdAt)}
            </time>
          </div>
        </li>
      ))}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </ul>
  );
}

/** Print orders for a dashboard tile: today, this week, or still under way. */
export function PodOrdersScreen({ when }: { when?: "today" | "week" | "open" }) {
  return (
    <Needs need="orders.view">
      <div className={styles.page}>
        <h1 className={styles.title}>{when ? TITLE[when] : "Print orders"}</h1>
        <Results key={when ?? "all"} when={when} />
      </div>
    </Needs>
  );
}
