"use client";

import { useCallback, useEffect, useState } from "react";
import { Needs } from "@/components/admin/AdminFrame";
import { DeliveryPanel } from "@/components/admin/DeliveryPanel";
import { Failed, Rows, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Icon, Input, Segmented, Tag } from "@/components/ui";
import { listCourierCharges, listDeliveries, type DeliveryKind } from "@/lib/api/admin";
import { CHARGES_TAB, chargeLine, chargeText, DELIVERY_TABS, deliveryLine, KIND_LABEL, LATE_TEXT, NO_CHARGES, NO_DELIVERIES, orderStatusText, wayText, type DeliveryTab } from "@/lib/deliveries";
import { ago, exact } from "@/lib/time";

function Deliveries({ status, kind, q }: { status: DeliveryTab; kind: DeliveryKind | ""; q: string }) {
  const onSignedOut = useOnSignedOut();
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(() => listDeliveries({ status, ...(kind ? { kind } : {}), ...(q ? { q } : {}) }), [status, kind, q]);
  const { items, setItems, loading, error, reload } = usePages(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>{q || kind ? "Nothing matches. Try another search." : NO_DELIVERIES[status]}</p>;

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
                <span className={`${styles.muted} ${styles.line}`}>{[`Trip: ${wayText(d)}`, d.handler && `With ${d.handler.name}`].filter(Boolean).join(" · ")}</span>
              </span>
              {d.late && <Tag tone="danger">{LATE_TEXT}</Tag>}
              {d.courier?.failed && <Tag tone="danger">Delivery failed</Tag>}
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
                onChanged={(after) => setItems((list) => list.map((x) => (x.id === after.id ? { ...x, trip: after.trip, orderStatus: after.orderStatus, since: after.since, late: after.late, courier: after.courier, handler: after.handler } : x)))}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Courier charges that differ from what the shop paid. A report only. */
function Charges() {
  const onSignedOut = useOnSignedOut();
  const { items, loading, error, reload } = usePages(listCourierCharges);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>{NO_CHARGES}</p>;
  return (
    <ul className={styles.list}>
      {items.map((c) => (
        <li key={c.id} className={styles.item}>
          <div className={styles.row}>
            <span className={styles.whoRow}>
              <span className={styles.name}>{`#${c.orderNo} · ${KIND_LABEL[c.kind]}`}</span>
              <span className={`${styles.muted} ${styles.line}`}>{chargeLine(c)}</span>
              <span className={`${styles.muted} ${styles.line}`}>{chargeText(c)}</span>
            </span>
            <time className={styles.time} dateTime={c.at} title={exact(c.at)}>
              {ago(c.at)}
            </time>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Print, shop and grocery orders to deliver: not accepted yet, nobody sent, trip cancelled, and on the way. */
export function DeliveriesScreen() {
  const [tab, setTab] = useState<DeliveryTab | typeof CHARGES_TAB.value>("stopped");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<DeliveryKind | "">("");

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  return (
    <Needs need="orders.view">
      <div className={styles.page}>
        <div className={styles.head}>
          <h1 className={styles.title}>Deliveries</h1>
          <Segmented label="Show" options={[...DELIVERY_TABS, CHARGES_TAB]} value={tab} onChange={setTab} />
        </div>
        {tab === "charges" ? (
          <Charges />
        ) : (
        <>
        <div className={styles.toolbar}>
          <Input label="Find an order" placeholder="Shop, city or order number" type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={60} autoComplete="off" />
          <select className={styles.select} aria-label="Kind of order" value={kind} onChange={(e) => setKind(e.target.value as DeliveryKind | "")}>
            <option value="">Every kind</option>
            {(Object.keys(KIND_LABEL) as DeliveryKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </div>
        <Deliveries key={`${tab}:${kind}:${q}`} status={tab} kind={kind} q={q} />
        </>
        )}
      </div>
    </Needs>
  );
}
