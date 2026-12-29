"use client";

import { useRef, useState } from "react";
import { Button, Input } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { newIdempotencyKey } from "@/lib/api/client";
import { dayLabel, type Order, type ShopOrder, type TeamOrder } from "@/lib/api/orders";
import styles from "./order.module.css";

type Dated = Pick<Order, "readyBy" | "readyMoved">;

/** "The shop needs longer: ..." with the date it first promised, once a shop moved it. */
export function ReadyMoved({ order }: { order: Dated }) {
  if (!order.readyMoved) return null;
  return <p className={styles.small}>{`Moved from ${dayLabel(order.readyMoved.from)}: ${order.readyMoved.reason}`}</p>;
}

/** The shop's ready date while it makes the order, and a way to move it. Same as the app. */
export function ReadyDate<T extends ShopOrder | TeamOrder>({
  order,
  delay,
  canManage,
  onChanged,
}: {
  order: T;
  delay: (id: string, days: number, reason: string, idempotencyKey: string) => Promise<T>;
  canManage: boolean;
  onChanged: (order: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  if (!order.readyBy || (order.status !== "accepted" && order.status !== "printing")) return null;
  const count = Number(days || "0");

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await delay(order.id, count, reason.trim(), key.current);
      // Kept until it works, so a retry after a lost answer can't add the days twice.
      key.current = newIdempotencyKey();
      setOpen(false);
      setDays("");
      setReason("");
      onChanged(next);
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.news}>
      <strong>{`Ready by ${dayLabel(order.readyBy)}`}</strong>
      <ReadyMoved order={order} />
      {open ? (
        <>
          <p className={styles.small}>The customer is told the new date and your reason. They can still report the order late from the first date you promised.</p>
          <Input label="How many more days?" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="2" />
          <Input label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="For example: waiting for more paper" />
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <div className={styles.actions}>
            <Button loading={busy} disabled={count < 1 || reason.trim().length < 5} onClick={() => void save()}>
              Move the ready date
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </>
      ) : (
        canManage && (
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => setOpen(true)}>
              Need more time
            </Button>
          </div>
        )
      )}
    </div>
  );
}
