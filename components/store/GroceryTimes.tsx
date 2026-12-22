"use client";

import { Button, Icon, Input, Switch } from "@/components/ui";
import type { GroceryHours, GrocerySetupView, WeeklySlotInput } from "@/lib/api/store";
import { QUARTER_HOURS } from "@/lib/appointments";
import { minutesText, WEEKDAYS, windowText } from "@/lib/store";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./store.module.css";

/** The API's clock stops at 23:45; a window ending at 00:00 runs to midnight. */
const CLOCKS = QUARTER_HOURS.slice(0, 96);
const CUTOFFS = [0, 15, 30, 45, 60, 90, 120, 180, 240, 360, 720, 1440];
const MAX_CAPACITY = 500;

export interface SlotDraft {
  /** The list's own key; `id` is the API's, kept so orders in the window keep their place. */
  key: string;
  id?: string;
  day: number;
  start: string;
  end: string;
  capacity: string;
}
export interface TimesDraft {
  slots: SlotDraft[];
  cutoffMinutes: number;
  asap: boolean;
  hours: GroceryHours;
}

let keys = 0;
const newKey = () => `n${++keys}`;

export const timesDraftOf = (setup: GrocerySetupView): TimesDraft => ({
  slots: setup.slots.map((s) => ({ key: s.id, id: s.id, day: s.day, start: s.start, end: s.end, capacity: String(s.capacity) })),
  cutoffMinutes: setup.cutoffMinutes,
  asap: setup.asap,
  hours: setup.hours,
});

export const slotsOf = (draft: TimesDraft): WeeklySlotInput[] =>
  [...draft.slots]
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
    .map((s) => ({ ...(s.id ? { id: s.id } : {}), day: s.day, start: s.start, end: s.end, capacity: Number(s.capacity) }));

const minutesOf = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
/** From and to in minutes after the day starts; an end before the start is the next day's. */
function spanOf(s: Pick<SlotDraft, "start" | "end">): [number, number] {
  const from = minutesOf(s.start);
  const to = minutesOf(s.end);
  return [from, to > from ? to : to + 24 * 60];
}
const overlaps = (a: SlotDraft, b: SlotDraft) => a.day === b.day && spanOf(a)[0] < spanOf(b)[1] && spanOf(b)[0] < spanOf(a)[1];

/** What's wrong with the week, the way the API would say it, or null. */
export function timesProblem(draft: TimesDraft, delivery: boolean, maxSlots: number | null): string | null {
  if (draft.hours.from === draft.hours.to) return "As-soon-as-possible hours end after they start.";
  if (maxSlots !== null && draft.slots.length > maxSlots) return `Up to ${maxSlots} delivery windows a week.`;
  for (const [i, s] of draft.slots.entries()) {
    if (s.start === s.end) return `A ${WEEKDAYS[s.day]} window ends when it starts.`;
    const capacity = Number(s.capacity);
    if (!/^\d+$/.test(s.capacity) || capacity < 1 || capacity > MAX_CAPACITY) return `Each window takes 1 to ${MAX_CAPACITY} orders.`;
    const clash = draft.slots.find((o, k) => k !== i && overlaps(s, o));
    if (clash) return `Two ${WEEKDAYS[s.day]} windows overlap: ${windowText(s.start, s.end)} and ${windowText(clash.start, clash.end)}.`;
  }
  if (delivery && !draft.asap && !draft.slots.length) return "Add a delivery window or turn on as soon as possible, so customers can choose a delivery time.";
  return null;
}

function ClockSelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className={vendor.field}>
      <span className={vendor.label}>{label}</span>
      <select className={vendor.select} value={value} onChange={(e) => onChange(e.target.value)}>
        {CLOCKS.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function SlotRow({ slot, onChange, onRemove, onEveryDay }: { slot: SlotDraft; onChange: (next: SlotDraft) => void; onRemove: () => void; onEveryDay: () => void }) {
  return (
    <li className={styles.weekRow}>
      <label className={vendor.field}>
        <span className={vendor.label}>Day</span>
        <select className={vendor.select} value={slot.day} onChange={(e) => onChange({ ...slot, day: Number(e.target.value) })}>
          {WEEKDAYS.map((d, i) => (
            <option key={d} value={i}>
              {d}
            </option>
          ))}
        </select>
      </label>
      <ClockSelect label="From" value={slot.start} onChange={(start) => onChange({ ...slot, start })} />
      <ClockSelect label="Until" value={slot.end} onChange={(end) => onChange({ ...slot, end })} />
      <Input
        label="Orders"
        value={slot.capacity}
        inputMode="numeric"
        onChange={(e) => onChange({ ...slot, capacity: e.target.value.replace(/\D/g, "").slice(0, 3) })}
      />
      <span className={vendor.inline}>
        <Button variant="ghost" onClick={onEveryDay} aria-label={`Add ${windowText(slot.start, slot.end)} to every day`}>
          Every day
        </Button>
        <Button variant="ghost" icon={<Icon name="trash" size={16} />} onClick={onRemove} aria-label={`Remove ${WEEKDAYS[slot.day]} ${windowText(slot.start, slot.end)}`} />
      </span>
    </li>
  );
}

/**
 * A grocery store's delivery times: as soon as possible within its hours, and a week of windows customers book, each
 * taking so many orders, closing a set time before it starts.
 */
export function GroceryTimes({ draft, onChange, maxSlots }: { draft: TimesDraft; onChange: (next: TimesDraft) => void; maxSlots: number | null }) {
  const set = (patch: Partial<TimesDraft>) => onChange({ ...draft, ...patch });
  const setSlot = (key: string, next: SlotDraft) => set({ slots: draft.slots.map((s) => (s.key === key ? next : s)) });
  const add = () => {
    const last = draft.slots.at(-1);
    const slot: SlotDraft = last
      ? { ...last, key: newKey(), id: undefined, day: (last.day + 1) % 7 }
      : { key: newKey(), day: 1, start: "09:00", end: "11:00", capacity: "10" };
    set({ slots: [...draft.slots, slot] });
  };
  const everyDay = (slot: SlotDraft) => {
    const extra = WEEKDAYS.map((_, day) => ({ ...slot, key: newKey(), id: undefined, day }))
      .filter((s) => s.day !== slot.day)
      .filter((s) => !draft.slots.some((o) => overlaps(s, o)));
    set({ slots: [...draft.slots, ...extra] });
  };
  const full = maxSlots !== null && draft.slots.length >= maxSlots;

  return (
    <>
      <h2 className={vendor.overline}>Delivery times</h2>
      <div className={vendor.switches}>
        <Switch
          checked={draft.asap}
          onChange={(asap) => set({ asap })}
          description="Customers can order for delivery as soon as it’s packed, within the hours below."
        >
          As soon as possible
        </Switch>
      </div>
      {draft.asap && (
        <div className={styles.weekRow}>
          <ClockSelect label="From" value={draft.hours.from} onChange={(from) => set({ hours: { ...draft.hours, from } })} />
          <ClockSelect label="Until" value={draft.hours.to} onChange={(to) => set({ hours: { ...draft.hours, to } })} />
        </div>
      )}

      <span className={vendor.label}>Delivery windows</span>
      <p className={vendor.faint}>Customers book a window for today or the next few days. Each takes up to the number of orders you set.</p>
      {draft.slots.length > 0 && (
        <ul className={styles.weekList}>
          {draft.slots.map((s) => (
            <SlotRow
              key={s.key}
              slot={s}
              onChange={(next) => setSlot(s.key, next)}
              onRemove={() => set({ slots: draft.slots.filter((x) => x.key !== s.key) })}
              onEveryDay={() => everyDay(s)}
            />
          ))}
        </ul>
      )}
      <div>
        <Button variant="secondary" icon={<Icon name="plus" size={16} />} disabled={full} onClick={add}>
          {draft.slots.length ? "Add another window" : "Add a window"}
        </Button>
      </div>
      {draft.slots.some((s) => s.id) && <p className={vendor.faint}>Removing a window doesn’t cancel orders already booked in it.</p>}

      <label className={vendor.field}>
        <span className={vendor.label}>Stop taking orders for a window</span>
        <select className={vendor.select} value={draft.cutoffMinutes} onChange={(e) => set({ cutoffMinutes: Number(e.target.value) })}>
          {[...new Set([...CUTOFFS, draft.cutoffMinutes])]
            .sort((a, b) => a - b)
            .map((m) => (
              <option key={m} value={m}>
                {m === 0 ? "When it starts" : `${minutesText(m)} before it starts`}
              </option>
            ))}
        </select>
      </label>
    </>
  );
}
