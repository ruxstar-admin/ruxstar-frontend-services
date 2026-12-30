"use client";

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { DateStrip, Legend, SlotGrid } from "@/components/turf/booking";
import { formError } from "@/lib/api/account";
import { apptRules, moveAppointment, moveTimes, type Appointment } from "@/lib/api/appointments";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { stripDays, whenText, WORDS } from "@/lib/appointments";
import type { PickSlot } from "@/lib/turf";
import order from "@/components/shop/order.module.css";

const STRIP_DAYS = 30;

/** The customer's one change of time: a day, a free time with the same person, then the old and new times to confirm. */
export function MoveBox({ item, onChanged, onClose }: { item: Appointment; onChanged: (next: Appointment) => void; onClose: () => void }) {
  const words = WORDS[item.module];
  const [now] = useState(Date.now);
  const rules = useLoad(() => apptRules(item.module), item.module);
  const days = useMemo(() => stripDays(Math.min(STRIP_DAYS, (rules.data?.bookAheadDays ?? 13) + 1), now), [now, rules.data?.bookAheadDays]);
  const [day, setDay] = useState(days[0]!.key);
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef<{ sig: string; key: string } | null>(null);
  const loaded = useLoad(() => moveTimes(item.module, item.id, day), day);
  const times = loaded.data?.date === day ? loaded.data : null;
  const slots = useMemo<PickSlot[]>(() => (times?.times ?? []).map((t) => ({ key: t.startAt, start: t.start, end: t.end, price: times!.items, state: t.free ? "free" : "booked" })), [times]);
  const time = times?.times.find((t) => t.startAt === chosen && t.free) ?? null;

  const move = async () => {
    if (!time) return;
    setBusy(true);
    setFailure(null);
    if (attempt.current?.sig !== time.startAt) attempt.current = { sig: time.startAt, key: newIdempotencyKey() };
    try {
      onChanged(await moveAppointment(item.module, item.id, time.startAt, attempt.current.key));
      onClose();
    } catch (err) {
      setFailure(formError(err).message);
      if (!keepIdempotencyKey(err)) attempt.current = null;
      if (err instanceof ApiError && err.code === "CONFLICT") {
        setChosen(null);
        loaded.reload();
      }
      setBusy(false);
    }
  };

  return (
    <div className={order.section}>
      <h2 className={order.overline}>Pick a new time</h2>
      <p className={order.small}>{`With ${item.staff.name}, for the same ${words.services} and price. You can do this once.`}</p>
      <DateStrip
        days={days}
        value={day}
        onChange={(next) => {
          setDay(next);
          setChosen(null);
        }}
      />
      {loaded.error && !times ? (
        <div className={order.news} role="alert">
          <p className={order.small}>{formError(loaded.error).message}</p>
          <Button variant="secondary" onClick={loaded.reload}>
            Try again
          </Button>
        </div>
      ) : !times ? (
        <p className={order.small}>Loading times…</p>
      ) : slots.length ? (
        <>
          <SlotGrid slots={slots} selected={chosen ? [chosen] : []} onPick={(key) => setChosen(key === chosen ? null : key)} />
          <Legend states={["free", "selected", "booked"]} />
        </>
      ) : (
        <p className={order.small}>{`${item.staff.name} has no times on this day. Try another date.`}</p>
      )}
      {time && (
        <div className={order.news}>
          <p className={order.small}>{`Now: ${whenText(item.startAt, item.endAt)}`}</p>
          <strong>{`New: ${whenText(time.startAt, time.endAt)}`}</strong>
        </div>
      )}
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <div className={order.actions}>
        <Button loading={busy} disabled={!time} onClick={() => void move()}>
          Confirm new time
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Keep my time
        </Button>
      </div>
    </div>
  );
}
