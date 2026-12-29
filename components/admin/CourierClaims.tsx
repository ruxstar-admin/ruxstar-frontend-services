"use client";

import { useState } from "react";
import { Fact, ReasonForm, styles } from "@/components/admin/parts";
import { Button, Input } from "@/components/ui";
import type { CourierClaim, DeliveryAct, StaffDeliveryDetail } from "@/lib/api/admin";
import { CLAIM_KIND, CLAIM_NOTE, claimLine, claimTitle } from "@/lib/deliveries";

type Open = CourierClaim["kind"] | { id: string; result: "paid" | "refused" } | null;

/** What Ruxstar asked the courier to pay for a lost or damaged parcel. The same as the app's. */
export function CourierClaims({ d, canManage, busy, act }: { d: StaffDeliveryDetail; canManage: boolean; busy: boolean; act: (what: DeliveryAct) => Promise<void> }) {
  const [open, setOpen] = useState<Open>(null);
  const [rupees, setRupees] = useState("");
  const claims = d.claims ?? [];
  if (!d.canClaim && claims.length === 0) return null;
  const kinds = (Object.keys(CLAIM_KIND) as CourierClaim["kind"][]).filter((k) => !claims.some((c) => c.kind === k && c.status === "open"));
  const amount = Math.round(Number(rupees) * 100);
  const send = (what: DeliveryAct) => void act(what).then(() => setOpen(null));

  return (
    <>
      <h3 className={styles.label}>Courier claims</h3>
      <p className={styles.muted}>{CLAIM_NOTE}</p>
      {claims.map((c) => (
        <dl key={c.id} className={styles.facts}>
          <Fact label={claimTitle(c)} value={<span style={{ whiteSpace: "pre-line" }}>{claimLine(c)}</span>} warn={c.status === "open"} />
          {canManage && c.status === "open" && (
            <div className={styles.actions}>
              <Button variant="secondary" disabled={busy} onClick={() => setOpen({ id: c.id, result: "paid" })}>
                Courier paid
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setOpen({ id: c.id, result: "refused" })}>
                Courier refused
              </Button>
            </div>
          )}
        </dl>
      ))}
      {canManage && open && typeof open === "object" && (
        <>
          {open.result === "paid" && <Input label="Amount paid (₹)" inputMode="decimal" value={rupees} onChange={(e) => setRupees(e.target.value.replace(/[^\d.]/g, ""))} error={rupees && !(amount > 0) ? "Enter the amount" : undefined} />}
          <ReasonForm
            key={open.id + open.result}
            prompt="What did the courier answer?"
            placeholder="For example: their email, and the date."
            confirm="Close the claim"
            busy={busy}
            onSubmit={(note) => (open.result === "refused" || amount > 0) && send({ do: "claim-close", claimId: open.id, result: open.result, note, ...(open.result === "paid" ? { amount } : {}) })}
            onCancel={() => setOpen(null)}
          />
        </>
      )}
      {canManage && typeof open === "string" && (
        <ReasonForm
          key={open}
          prompt="What happened, and what shows it?"
          placeholder="For example: the box was open at the door. The customer’s photos are in their report."
          confirm="Save the claim"
          busy={busy}
          onSubmit={(note) => send({ do: "claim", kind: open, note })}
          onCancel={() => setOpen(null)}
        />
      )}
      {canManage && d.canClaim && open === null && kinds.length > 0 && (
        <div className={styles.actions}>
          {kinds.map((k) => (
            <Button key={k} variant="secondary" disabled={busy} onClick={() => setOpen(k)}>
              {`Claim: ${CLAIM_KIND[k].toLowerCase()}`}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}
