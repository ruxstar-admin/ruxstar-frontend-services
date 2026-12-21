"use client";

import type { Hours } from "@/lib/api/appointments";
import { DAY_LONG, QUARTER_HOURS, WEEK } from "@/lib/appointments";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/turf/turf.module.css";

interface DayDraft {
  open: boolean;
  from: string;
  to: string;
}
export type WeekDraft = Record<number, DayDraft>;

const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

/** The week as the form edits it. With no `hours` yet, `open` days start open from `from` to `to`. */
export function weekDraftOf(hours: readonly Hours[] | undefined, fallback: { open: readonly number[]; from: string; to: string }): WeekDraft {
  const week: WeekDraft = {};
  for (const d of WEEK) {
    const h = hours?.find((x) => x.day === d);
    week[d] = h ? { open: true, from: h.open, to: h.close } : { open: !hours && fallback.open.includes(d), from: fallback.from, to: fallback.to };
  }
  return week;
}

export const hoursOf = (week: WeekDraft): Hours[] => WEEK.filter((day) => week[day].open).map((day) => ({ day, open: week[day].from, close: week[day].to }));

/** `day<n>` for each open day that closes before it opens. */
export function weekErrors(week: WeekDraft): Record<string, string> {
  const e: Record<string, string> = {};
  for (const day of WEEK) {
    const h = week[day];
    if (h.open && minutes(h.to) <= minutes(h.from)) e[`day${day}`] = "Close after it opens";
  }
  return e;
}

function DayRow({ day, value, off, error, onChange }: { day: number; value: DayDraft; off: string; error?: string; onChange: (next: DayDraft) => void }) {
  return (
    <li>
      <label>
        <input type="checkbox" checked={value.open} onChange={(e) => onChange({ ...value, open: e.target.checked })} />
        {DAY_LONG[day]}
      </label>
      {value.open ? (
        <>
          <select className={vendor.select} aria-label={`${DAY_LONG[day]} from`} value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })}>
            {QUARTER_HOURS.slice(0, -1).map((h) => (
              <option key={h.value} value={h.value}>
                {h.label}
              </option>
            ))}
          </select>
          <select className={vendor.select} aria-label={`${DAY_LONG[day]} until`} value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })}>
            {QUARTER_HOURS.slice(1).map((h) => (
              <option key={h.value} value={h.value}>
                {h.label}
              </option>
            ))}
          </select>
        </>
      ) : (
        <span className={vendor.faint}>{off}</span>
      )}
      {error && (
        <p className={vendor.error} role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

/** A week of open hours on the quarter hour, a row a day. Untick a day to close it. */
export function HoursFields({
  label,
  off,
  week,
  errors,
  onChange,
}: {
  label: string;
  /** What a day without hours says: "Closed", "Day off". */
  off: string;
  week: WeekDraft;
  errors: Record<string, string | undefined>;
  onChange: (next: WeekDraft) => void;
}) {
  return (
    <div className={vendor.field}>
      <span className={vendor.label}>{label}</span>
      <ul className={styles.hours}>
        {WEEK.map((day) => (
          <DayRow key={day} day={day} value={week[day]} off={off} error={errors[`day${day}`]} onChange={(next) => onChange({ ...week, [day]: next })} />
        ))}
      </ul>
    </div>
  );
}
