"use client";

import { useCallback } from "react";
import { Button, Tag } from "@/components/ui";
import { usePages } from "@/components/social/use-pages";
import { staffClasses } from "@/lib/api/coaching";
import { momentText } from "@/lib/stays";
import { Failed, Rows, styles } from "./parts";

/** Classes that have started, newest first, with how many came. */
export function ClassAttendance({ courseId }: { courseId: string }) {
  const load = useCallback((cursor?: string) => staffClasses(courseId, cursor), [courseId]);
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages(load);
  return (
    <section className={styles.group}>
      <h2 className={styles.subtitle}>Class attendance</h2>
      {loading ? (
        <Rows count={2} height={64} />
      ) : error && items.length === 0 ? (
        <Failed error={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <p className={styles.muted}>No class has started yet.</p>
      ) : (
        <ul className={styles.list}>
          {items.map((c) => (
            <li key={c.id} className={styles.item}>
              <div className={styles.row}>
                <span className={styles.whoRow}>
                  <span className={styles.name}>{momentText(c.startsAt)}</span>
                  <span className={`${styles.muted} ${styles.line}`}>{c.batch.name}</span>
                </span>
                <span className={styles.tags}>
                  {c.status === "cancelled" ? <Tag>Cancelled</Tag> : c.marked ? <Tag tone="success">{`${c.present} of ${c.students} came`}</Tag> : <Tag tone="warning">Not marked</Tag>}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <Button variant="ghost" loading={loadingMore} onClick={more}>
          Show older classes
        </Button>
      )}
    </section>
  );
}
