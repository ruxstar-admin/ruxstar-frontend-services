"use client";

import { Button, Icon } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { hallCalendar, type CalendarDay, type HallCalendar } from "@/lib/api/halls";
import { addMonths, dayLong, monthText, monthWeeks, SESSION_LABEL, WEEK_HEAD } from "@/lib/halls";
import order from "@/components/shop/order.module.css";
import shop from "@/components/shop/shop.module.css";
import styles from "./halls.module.css";

/** One hall's month, kept only while it is the hall and month asked for. */
export function useHallCalendar(hallId: string | null, month: string) {
  const key = hallId ? `${hallId}|${month}` : "";
  const loaded = useLoad(() => (hallId ? hallCalendar(hallId, month) : Promise.resolve(null)), key);
  const calendar = loaded.data && loaded.data.hall.id === hallId && loaded.data.month === month ? loaded.data : null;
  return { calendar, error: loaded.error, reload: loaded.reload };
}

const freeOf = (d: CalendarDay) => d.sessions.filter((s) => s.free);

function label(d: CalendarDay): string {
  if (!d.bookable) return `${dayLong(d.date)}: not taking bookings`;
  const free = freeOf(d);
  if (!free.length) return `${dayLong(d.date)}: booked`;
  return `${dayLong(d.date)}: ${free.map((s) => SESSION_LABEL[s.session].toLowerCase()).join(", ")} free`;
}

/**
 * A month of one hall: each day shows a dot per session, filled when it's free. Days that are past, too far ahead or
 * fully booked can't be picked.
 */
export function MonthGrid({
  calendar,
  error,
  reload,
  month,
  onMonth,
  first,
  last,
  value,
  onPick,
}: {
  calendar: HallCalendar | null;
  error: unknown;
  reload: () => void;
  month: string;
  onMonth: (month: string) => void;
  /** The earliest and latest months to page to. */
  first: string;
  last: string;
  value: string | null;
  onPick: (date: string) => void;
}) {
  return (
    <div className={order.section}>
      <div className={styles.monthHead}>
        <button type="button" className={styles.monthNav} disabled={month <= first} aria-label="Previous month" onClick={() => onMonth(addMonths(month, -1))}>
          <Icon name="arrow-left" size={18} />
        </button>
        <strong aria-live="polite">{monthText(month)}</strong>
        <button type="button" className={styles.monthNav} disabled={month >= last} aria-label="Next month" onClick={() => onMonth(addMonths(month, 1))}>
          <Icon name="arrow-right" size={18} />
        </button>
      </div>
      {error && !calendar ? (
        <div className={order.news} role="alert">
          <p className={order.small}>{formError(error).message}</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : !calendar ? (
        <div className={shop.skeletonCard} aria-busy />
      ) : (
        <div role="grid" aria-label={`${calendar.hall.name}, ${monthText(month)}`}>
          <div className={styles.month} role="row">
            {WEEK_HEAD.map((d) => (
              <span key={d} className={styles.weekday} role="columnheader">
                {d}
              </span>
            ))}
          </div>
          {monthWeeks(calendar.days).map((week, w) => (
            <div key={w} className={styles.month} role="row" style={{ marginTop: 4 }}>
              {week.map((d, i) =>
                d ? (
                  <span key={d.date} role="gridcell">
                    <button
                      type="button"
                      className={styles.date}
                      data-state={d.bookable && !freeOf(d).length ? "full" : undefined}
                      disabled={!d.bookable || !freeOf(d).length}
                      aria-pressed={value === d.date}
                      aria-label={label(d)}
                      onClick={() => onPick(d.date)}
                    >
                      {Number(d.date.slice(8, 10))}
                      {d.bookable && (
                        <span className={styles.marks} aria-hidden>
                          {d.sessions.map((s) => (
                            <span key={s.session} className={styles.mark} data-free={s.free || undefined} />
                          ))}
                        </span>
                      )}
                    </button>
                  </span>
                ) : (
                  <span key={`blank-${i}`} role="gridcell" />
                ),
              )}
            </div>
          ))}
        </div>
      )}
      <p className={order.faint}>Each dot is one of the hall’s sessions, in the order morning, evening, full day; a filled dot is still free.</p>
    </div>
  );
}
