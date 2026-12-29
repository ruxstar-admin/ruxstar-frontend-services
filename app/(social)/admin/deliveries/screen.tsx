"use client";

import { useCallback, useEffect, useState } from "react";
import { Needs } from "@/components/admin/AdminFrame";
import { DeliveryPanel } from "@/components/admin/DeliveryPanel";
import { Failed, Rows, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Icon, Segmented, Tag } from "@/components/ui";
import { listDeliveries } from "@/lib/api/admin";
import { DELIVERY_TABS, deliveryLine, NO_DELIVERIES, orderStatusText, tripStatusText, type DeliveryTab } from "@/lib/deliveries";
import { ago, exact } from "@/lib/time";

function Deliveries({ status }: { status: DeliveryTab }) {
  const onSignedOut = useOnSignedOut();
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(() => listDeliveries(status), [status]);
  const { items, setItems, loading, error, reload } = usePages(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>{NO_DELIVERIES[status]}</p>;

  return (
    <ul className={styles.list}>
      {items.map((d) => {
        const expanded = open === d.id;
        return (
          <li key={d.id} className={styles.item} data-open={expanded || undefined}>
            <button type="button" className={styles.row} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : d.id)}>
              <span className={styles.whoRow}>
                <span className={styles.name}>{`#${d.orderNo} · ${d.item}`}</span>
                <span className={`${styles.muted} ${styles.line}`}>{deliveryLine(d)}</span>
                <span className={`${styles.muted} ${styles.line}`}>{`Trip: ${tripStatusText(d.trip)}`}</span>
              </span>
              <Tag tone="neutral">{orderStatusText(d.orderStatus)}</Tag>
              <time className={styles.time} dateTime={d.since} title={exact(d.since)}>
                {ago(d.since)}
              </time>
              <Icon name="chevron-down" size={20} className={styles.chevron} />
            </button>
            {expanded && (
              <DeliveryPanel
                kind={d.kind}
                id={d.id}
                onChanged={(after) => setItems((list) => list.map((x) => (x.id === after.id ? { ...x, trip: after.trip, orderStatus: after.orderStatus, since: after.since } : x)))}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Print, shop and grocery orders to deliver: those whose trip was cancelled, those nobody was sent for, and those on the way. */
export function DeliveriesScreen() {
  const [tab, setTab] = useState<DeliveryTab>("stopped");
  return (
    <Needs need="orders.view">
      <div className={styles.page}>
        <div className={styles.head}>
          <h1 className={styles.title}>Deliveries</h1>
          <Segmented label="Show" options={[...DELIVERY_TABS]} value={tab} onChange={setTab} />
        </div>
        <Deliveries key={tab} status={tab} />
      </div>
    </Needs>
  );
}
