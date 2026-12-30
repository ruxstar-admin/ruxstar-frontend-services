"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Input } from "@/components/ui";
import { useActionKey } from "@/components/turf/desk";
import { formError } from "@/lib/api/account";
import { addOfflineMember, type PaidBy, type PlanKind } from "@/lib/api/gym";
import { deskMemberHref, istToday, PLAN_KINDS, PLAN_LABEL } from "@/lib/gym";
import vendor from "@/components/vendor/vendor.module.css";
import order from "@/components/shop/order.module.css";

const PLANS = PLAN_KINDS.filter((k) => k !== "trial");
const METHODS: { value: PaidBy; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
];

/** Adding someone who joined and paid at the gym, so they're on the members list and can check in. Same as the app. */
export function AddMember({ gymId, onClose }: { gymId: string; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [plan, setPlan] = useState<PlanKind>("month_1");
  const [startDate, setStartDate] = useState(() => istToday());
  const [paid, setPaid] = useState("");
  const [method, setMethod] = useState<PaidBy>("cash");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const nameError = name.trim().length < 2 ? "Their name" : undefined;
  const phoneError = /^[6-9]\d{9}$/.test(phone) ? undefined : "A 10-digit mobile number";
  const dateError = startDate ? undefined : "The day it started";

  const add = async () => {
    setShown(true);
    if (nameError || phoneError || dateError) return;
    setBusy(true);
    setFailure(null);
    const body = { name: name.trim(), phone, plan, startDate, paid: paid ? Math.round(Number(paid) * 100) : null, method };
    try {
      const member = await addOfflineMember(gymId, body, key.keyFor(JSON.stringify(body)));
      key.settle();
      router.push(deskMemberHref(member.id));
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
      setBusy(false);
    }
  };

  return (
    <form
      className={order.news}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void add();
      }}
    >
      <strong>Add a member who paid at the gym</strong>
      <p className={order.small}>No money moves on Ruxstar. If they have a Ruxstar account with this number, or make one later, the membership and pass show there.</p>
      <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" error={shown ? nameError : undefined} />
      <Input
        label="Mobile number"
        type="tel"
        inputMode="numeric"
        value={phone}
        onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
        autoComplete="off"
        error={shown ? phoneError : undefined}
      />
      <div className={vendor.field}>
        <span className={vendor.label} id="plan-label">
          Plan
        </span>
        <div className={vendor.chips} role="group" aria-labelledby="plan-label">
          {PLANS.map((k) => (
            <button key={k} type="button" className={vendor.chip} aria-pressed={plan === k} onClick={() => setPlan(k)}>
              {PLAN_LABEL[k]}
            </button>
          ))}
        </div>
      </div>
      <Input label="Started on" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} hint="Can be in the past, if the plan isn’t over" error={shown ? dateError : undefined} />
      <Input label="Amount paid (₹, optional)" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value.replace(/[^\d.]/g, "").slice(0, 9))} hint="For your records" />
      <div className={vendor.field}>
        <span className={vendor.label} id="method-label">
          Paid by
        </span>
        <div className={vendor.chips} role="group" aria-labelledby="method-label">
          {METHODS.map((m) => (
            <button key={m.value} type="button" className={vendor.chip} aria-pressed={method === m.value} onClick={() => setMethod(m.value)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <div className={order.actions}>
        <Button type="submit" loading={busy}>
          Add member
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
          Not now
        </Button>
      </div>
    </form>
  );
}
