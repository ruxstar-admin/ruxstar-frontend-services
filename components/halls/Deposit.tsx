"use client";

import { useState } from "react";
import { Button, Input } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { useActionKey } from "@/components/turf/desk";
import { formError } from "@/lib/api/account";
import { claimDeposit, type DeskBooking, type HallDeposit } from "@/lib/api/halls";
import { money } from "@/lib/api/shops";
import { depositText } from "@/lib/halls";
import order from "@/components/shop/order.module.css";

/** Where a booking's refundable deposit stands. */
export function DepositBox({ deposit, viewer }: { deposit: HallDeposit; viewer: "customer" | "venue" }) {
  return (
    <div className={order.news}>
      <strong>Refundable deposit</strong>
      <p className={order.small}>{depositText(deposit, viewer)}</p>
    </div>
  );
}

/** The venue asking to keep part of the deposit for damage. Ruxstar decides. */
export function DamageBox({ item, onChanged }: { item: DeskBooking; onChanged: (next: DeskBooking) => void }) {
  const [open, setOpen] = useState(false);
  const [rupees, setRupees] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const most = item.deposit?.amount ?? 0;
  const amount = Math.round(Number(rupees) * 100);
  const why = reason.trim();
  const ready = amount >= 100 && amount <= most && why.length >= 10;

  const send = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const next = await claimDeposit(item.id, { amount, reason: why }, key.keyFor(`${amount}|${why}`));
      key.settle();
      setOpen(false);
      onChanged(next);
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <div className={order.actions}>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Report damage
        </Button>
      </div>
    );
  }
  return (
    <div className={order.news}>
      <strong>Report damage</strong>
      <p className={order.small}>{`Ask to keep up to ${money(most)} of the deposit. Ruxstar checks it and decides. The customer sees what you write.`}</p>
      <Input
        label="Amount to keep (₹)"
        inputMode="decimal"
        value={rupees}
        onChange={(e) => setRupees(e.target.value.replace(/[^\d.]/g, "").slice(0, 9))}
        error={rupees && !(amount >= 100 && amount <= most) ? `From ₹1 to ${money(most)}` : undefined}
      />
      <TextArea label="What was damaged" value={reason} onChange={setReason} max={500} placeholder="Like “Two stage lights were broken”" />
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <div className={order.actions}>
        <Button loading={busy} disabled={!ready} onClick={() => void send()}>
          Send to Ruxstar
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
          Not now
        </Button>
      </div>
    </div>
  );
}
