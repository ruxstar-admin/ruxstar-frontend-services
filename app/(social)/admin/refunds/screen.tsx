"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Needs, useCan } from "@/components/admin/AdminFrame";
import { Failed, Fact, Rows, styles } from "@/components/admin/parts";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Icon, Segmented, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { listRefunds, retryRefund, unmatchedPayments, type StaffRefund } from "@/lib/api/admin";
import { newIdempotencyKey } from "@/lib/api/client";
import { money } from "@/lib/api/shops";
import { ago, exact } from "@/lib/time";

type Tab = "failed" | "pending" | "unmatched";

const TABS: { value: Tab; label: string }[] = [
  { value: "failed", label: "Failed" },
  { value: "pending", label: "On the way" },
  { value: "unmatched", label: "Unmatched payments" },
];

function RefundDetail({ refund, onSent }: { refund: StaffRefund; onSent: (after: StaffRefund) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("orders.manage");
  const [sending, setSending] = useState(false);
  const key = useRef(newIdempotencyKey());

  async function send() {
    setSending(true);
    try {
      const after = await retryRefund(refund, key.current);
      key.current = newIdempotencyKey();
      onSent(after);
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={styles.detail}>
      <dl className={styles.facts}>
        <Fact label="Order" value={`#${refund.order.orderNo} · ${refund.order.label}`} />
        <Fact label="Business" value={refund.business} />
        <Fact label="Asked for" value={exact(refund.at)} />
        <Fact label="Customer told to expect it by" value={exact(refund.expectedBy)} warn={refund.overdue} />
        <Fact label="Sent to Cashfree" value={`${refund.attempts} ${refund.attempts === 1 ? "time" : "times"}`} warn={refund.attempts > 1} />
        {refund.lastTriedAt && <Fact label="Last tried" value={ago(refund.lastTriedAt)} />}
        <Fact label="Refund ID" value={refund.id} />
      </dl>
      {refund.reason && <p className={styles.note}>{refund.reason}</p>}
      {refund.lastError && <p className={styles.note}>{`Cashfree said: ${refund.lastError}`}</p>}
      {canManage ? (
        <div className={styles.actions}>
          <Button variant="secondary" loading={sending} onClick={() => void send()}>
            {refund.status === "failed" ? "Send it again" : "Check with Cashfree now"}
          </Button>
        </div>
      ) : (
        <p className={styles.note}>This needs the “Refund and settle orders” permission.</p>
      )}
    </div>
  );
}

function Refunds({ status }: { status: "failed" | "pending" }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(() => listRefunds(status), [status]);
  const { items, setItems, loading, error, reload } = usePages(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>{status === "failed" ? "No failed refunds." : "No refunds on the way."}</p>;

  const sent = (after: StaffRefund) => {
    if (after.status === status) {
      setItems((list) => list.map((x) => (x.id === after.id ? after : x)));
      toast(after.status === "failed" ? "Cashfree turned it down again." : "Still on its way. It is checked again every few minutes.", after.status === "failed" ? "danger" : "neutral");
      return;
    }
    setOpen(null);
    setItems((list) => list.filter((x) => x.id !== after.id));
    const text = { done: `${money(after.amount)} went back to ${after.customer.name}.`, pending: `Sent. ${money(after.amount)} is on its way to ${after.customer.name}.`, failed: "Cashfree turned it down." };
    toast(text[after.status], after.status === "failed" ? "danger" : "success");
  };

  return (
    <ul className={styles.list}>
      {items.map((r) => {
        const expanded = open === r.id;
        return (
          <li key={r.id} className={styles.item} data-open={expanded || undefined}>
            <button type="button" className={styles.row} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : r.id)}>
              <Avatar name={r.customer.name} size={44} />
              <span className={styles.whoRow}>
                <span className={styles.name}>{`${money(r.amount)} · ${r.customer.name}`}</span>
                <span className={`${styles.muted} ${styles.line}`}>{`#${r.order.orderNo} · ${r.business}`}</span>
              </span>
              {r.overdue && <Tag tone="warning">Overdue</Tag>}
              <Tag tone={r.status === "failed" ? "danger" : "neutral"}>{r.status === "failed" ? "Failed" : "On the way"}</Tag>
              <time className={styles.time} dateTime={r.at} title={exact(r.at)}>
                {ago(r.at)}
              </time>
              <Icon name="chevron-down" size={20} className={styles.chevron} />
            </button>
            {expanded && <RefundDetail refund={r} onSent={sent} />}
          </li>
        );
      })}
    </ul>
  );
}

function Unmatched() {
  const onSignedOut = useOnSignedOut();
  const { items, loading, error, reload } = usePages(unmatchedPayments);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>Every payment belongs to an order.</p>;

  return (
    <ul className={styles.list}>
      {items.map((e) => (
        <li key={e.id} className={styles.item}>
          <div className={styles.detail}>
            <dl className={styles.facts}>
              <Fact label="Cashfree order" value={e.gatewayOrderId} />
              <Fact label="Event" value={e.type} />
              {e.amount !== null && <Fact label="Amount" value={money(e.amount)} />}
              <Fact label="Last sent" value={exact(e.lastAt)} />
              <Fact label="Times sent" value={String(e.count)} />
            </dl>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Refunds Cashfree turned down, to send again; those still on their way; and payments no order has. */
export function RefundsScreen() {
  const [tab, setTab] = useState<Tab>("failed");
  return (
    <Needs need="orders.view">
      <div className={styles.page}>
        <div className={styles.head}>
          <h1 className={styles.title}>Refunds</h1>
          <Segmented label="Show" options={TABS} value={tab} onChange={setTab} />
        </div>
        {tab === "unmatched" ? <Unmatched /> : <Refunds key={tab} status={tab} />}
      </div>
    </Needs>
  );
}
