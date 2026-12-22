"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Icon, Input, Segmented, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { deskBack, useHallsDesk } from "@/components/halls/desk";
import { Legend, LOOK } from "@/components/turf/booking";
import { useActionKey } from "@/components/turf/desk";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { blockSession, deskCalendar, unblockSession, type DeskCalendar, type DeskHall, type HalfView, type SessionName } from "@/lib/api/halls";
import { money } from "@/lib/api/shops";
import {
  addMonths,
  BOOKING_STATUS,
  dayLong,
  deskBookingHref,
  istToday,
  isMonth,
  monthOf,
  monthText,
  monthWeeks,
  plural,
  rangeText,
  SESSION_LABEL,
  WEEK_HEAD,
} from "@/lib/halls";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";
import shop from "@/components/shop/shop.module.css";
import turf from "@/components/turf/turf.module.css";
import styles from "@/components/halls/halls.module.css";

/** Customers book while you look, so the calendar refreshes this often while the tab is open. */
const REFRESH_MS = 60_000;

type Half = "am" | "pm";
type Day = DeskHall["days"][number];

const HALF_WORD: Record<Half, string> = { am: "Morning", pm: "Evening" };
const HALVES_OF: Record<SessionName, Half[]> = { morning: ["am"], evening: ["pm"], full_day: ["am", "pm"] };

function halfText(h: HalfView): string {
  if (h.state === "free") return "Free";
  if (h.state === "blocked") return h.note ?? "Blocked";
  if (h.state === "held") return "Being paid for";
  return h.booking?.customerName ?? "Booked";
}

function Notice({ children }: { children: string }) {
  return <p className={order.faint}>{children}</p>;
}

function FreePanel({ hall, day, half, can, onDone }: { hall: DeskHall; day: Day; half: Half; can: boolean; onDone: (message: string) => void }) {
  const options = hall.sessions.filter((s) => HALVES_OF[s.session].includes(half) && HALVES_OF[s.session].every((h) => day[h].state === "free"));
  const [session, setSession] = useState<SessionName | null>(options[0]?.session ?? null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const past = day.date < istToday();
  const picked = options.find((s) => s.session === session);

  const block = async () => {
    if (!session) return;
    const body = { hallId: hall.id, date: day.date, session, ...(note.trim() ? { note: note.trim() } : {}) };
    setBusy(true);
    setFailure(null);
    try {
      await blockSession(body, key.keyFor(JSON.stringify(body)));
      key.settle();
      onDone(`Blocked ${hall.name}, ${dayLong(day.date)}, ${SESSION_LABEL[session].toLowerCase()}.`);
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={turf.deskPanel} aria-label="Block a session">
      <h2>{`${hall.name} · ${dayLong(day.date)}`}</h2>
      <span className={order.small}>{`${HALF_WORD[half]} free`}</span>
      {past ? (
        <Notice>This day is over.</Notice>
      ) : !options.length ? (
        <Notice>{`${hall.name} has no session that takes only free time here. Add one in the hall’s settings, or free the other half first.`}</Notice>
      ) : can ? (
        <>
          {options.length > 1 && (
            <Segmented label="Session to block" options={options.map((s) => ({ value: s.session, label: s.name }))} value={session} onChange={setSession} />
          )}
          {picked && <span className={order.small}>{`${picked.name}, ${rangeText(picked.start, picked.end)}`}</span>}
          <Input label="Note for your team (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Like “Booked offline” or “Maintenance”" />
          {failure && (
            <p className={order.error} role="alert">
              {failure}
            </p>
          )}
          <div className={order.actions}>
            <Button icon={<Icon name="lock" size={16} />} loading={busy} disabled={!session} onClick={() => void block()}>
              {picked ? `Block the ${picked.name.toLowerCase()}` : "Block"}
            </Button>
          </div>
          <Notice>No one can book it then. Unblock it any time.</Notice>
        </>
      ) : (
        <Notice>You can’t block dates here. Ask the owner to allow it.</Notice>
      )}
    </section>
  );
}

function BlockedPanel({ hall, day, half, can, onDone }: { hall: DeskHall; day: Day; half: Half; can: boolean; onDone: (message: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const h = day[half];
  const session: SessionName = h.session ?? (half === "am" ? "morning" : "evening");
  const why = [h.note, h.by && `by ${h.by}`].filter(Boolean).join(", ");

  const unblock = async () => {
    const body = { hallId: hall.id, date: day.date, session };
    setBusy(true);
    setFailure(null);
    try {
      await unblockSession(body, key.keyFor(JSON.stringify(body)));
      key.settle();
      onDone(`Unblocked ${hall.name}, ${dayLong(day.date)}, ${SESSION_LABEL[session].toLowerCase()}.`);
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={turf.deskPanel} aria-label="Blocked session">
      <h2>{`${hall.name} · ${dayLong(day.date)}`}</h2>
      <span className={order.small}>{`${SESSION_LABEL[session]} blocked${why ? `: ${why}` : ""}`}</span>
      {can ? (
        <>
          {failure && (
            <p className={order.error} role="alert">
              {failure}
            </p>
          )}
          <div className={order.actions}>
            <Button variant="secondary" icon={<Icon name="undo" size={16} />} loading={busy} onClick={() => void unblock()}>
              Unblock
            </Button>
          </div>
          <Notice>It can be booked again straight away.</Notice>
        </>
      ) : (
        <Notice>You can’t unblock dates here. Ask the owner to allow it.</Notice>
      )}
    </section>
  );
}

function BookingPanel({ hall, day, half, canCancel }: { hall: DeskHall; day: Day; half: Half; canCancel: boolean }) {
  const h = day[half];
  const b = h.booking;
  const session = h.session ? SESSION_LABEL[h.session] : HALF_WORD[half];
  const held = h.state === "held";
  if (!b) {
    return (
      <section className={turf.deskPanel} aria-label="Booking">
        <h2>{`${hall.name} · ${dayLong(day.date)}`}</h2>
        <span className={order.small}>{held ? `${session}: someone is paying.` : `${session}: booked.`}</span>
      </section>
    );
  }
  const status = BOOKING_STATUS[b.status];
  return (
    <section className={turf.deskPanel} aria-label="Booking">
      <div className={order.titleRow}>
        <h2>{held ? "Someone is paying" : b.customerName}</h2>
        <Tag tone={b.overdue ? "warning" : status.tone}>{b.overdue ? "Balance overdue" : status.label}</Tag>
      </div>
      <span className={order.small}>{[`${hall.name} · ${dayLong(day.date)}`, session, `#${b.orderNo}`].join(" · ")}</span>
      {b.guests !== null && <span className={order.small}>{plural(b.guests, "guest")}</span>}
      {!held && b.due > 0 && <span className={order.small}>{b.overdue ? `${money(b.due)} balance not paid by the due date` : `${money(b.due)} balance still to pay`}</span>}
      {held && <Notice>The session is held while they pay. It frees up if they don’t.</Notice>}
      {!held && (
        <div className={order.actions}>
          <Link className={order.small} href={deskBookingHref(b.id)}>
            {canCancel ? "Open booking or cancel it" : "Open booking"}
          </Link>
        </div>
      )}
    </section>
  );
}

function Totals({ calendar }: { calendar: DeskCalendar }) {
  const t = calendar.totals;
  return (
    <div className={turf.totals} role="status">
      <Tag>{`${plural(t.booked, "booking")} this month`}</Tag>
      {t.blocked > 0 && <Tag>{`${plural(t.blocked, "half day")} blocked`}</Tag>}
    </div>
  );
}

function Month({ hall, today, picked, onPick }: { hall: DeskHall; today: string; picked: { date: string; half: Half } | null; onPick: (date: string, half: Half) => void }) {
  return (
    <div className={turf.boardWrap}>
      <div role="grid" aria-label={`${hall.name}, ${monthText(monthOf(hall.days[0]?.date ?? today))}`} style={{ padding: 8 }}>
        <div className={styles.deskMonth} role="row">
          {WEEK_HEAD.map((d) => (
            <span key={d} className={styles.weekday} role="columnheader">
              {d}
            </span>
          ))}
        </div>
        {monthWeeks(hall.days).map((week, w) => (
          <div key={w} className={styles.deskMonth} role="row" style={{ marginTop: 4 }}>
            {week.map((d, i) =>
              d ? (
                <div key={d.date} role="gridcell" className={styles.deskDay} data-past={d.date < today || undefined} data-today={d.date === today || undefined}>
                  <span>{Number(d.date.slice(8, 10))}</span>
                  {(["am", "pm"] as const).map((half) => {
                    const h = d[half];
                    const look = h.state === "free" ? LOOK.free : LOOK[h.state];
                    return (
                      <button
                        key={half}
                        type="button"
                        className={styles.half}
                        data-state={h.state === "free" ? undefined : h.state}
                        data-overdue={h.booking?.overdue || undefined}
                        aria-pressed={picked?.date === d.date && picked.half === half}
                        aria-label={`${dayLong(d.date)}, ${HALF_WORD[half].toLowerCase()}: ${halfText(h)}`}
                        onClick={() => onPick(d.date, half)}
                      >
                        <Icon name={look.icon} size={12} />
                        <span>{halfText(h)}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span key={`blank-${i}`} role="gridcell" />
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A venue's month for its owner and team: each hall's mornings and evenings, booked, being paid for, blocked or free.
 * Tap a free half to block it, a blocked one to free it, a booking to see who. What each person can do comes from the
 * team permissions.
 */
export function HallsDeskScreen({ id, month: initialMonth, hall: initialHall }: { id: string; month?: string; hall?: string }) {
  const { venues, venue, can } = useHallsDesk(id);
  const [today] = useState(() => istToday());
  const thisMonth = monthOf(today);
  const [month, setMonth] = useState(() => (isMonth(initialMonth) ? initialMonth : thisMonth));
  const [hallId, setHallId] = useState<string | null>(initialHall ?? null);
  const [picked, setPicked] = useState<{ date: string; half: Half } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const loaded = useLoad(() => deskCalendar(id, month), `${id}:${month}`);
  const calendar = loaded.data?.month === month ? loaded.data : null;
  const { reload } = loaded;
  const back = deskBack(venue, id);
  const hall = calendar ? (calendar.halls.find((h) => h.id === hallId) ?? calendar.halls[0] ?? null) : null;
  const day = hall && picked ? hall.days.find((d) => d.date === picked.date) : undefined;

  useEffect(() => {
    const query = new URLSearchParams();
    if (month !== thisMonth) query.set("month", month);
    if (hallId) query.set("hall", hallId);
    const q = query.toString();
    window.history.replaceState(null, "", q ? `/desk/halls/${id}?${q}` : `/desk/halls/${id}`);
  }, [id, month, hallId, thisMonth]);

  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onShow);
    const tick = setInterval(() => document.visibilityState === "visible" && reload(), REFRESH_MS);
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      clearInterval(tick);
    };
  }, [reload]);

  const goTo = (next: string) => {
    setMonth(next);
    setPicked(null);
    setMessage(null);
  };

  const onPick = (date: string, half: Half) => {
    setMessage(null);
    setPicked((p) => (p?.date === date && p.half === half ? null : { date, half }));
  };

  const done = (text: string) => {
    setPicked(null);
    setMessage(text);
    reload();
  };

  const forbidden = loaded.error instanceof ApiError && (loaded.error.status === 403 || loaded.error.status === 404);
  const state = day && picked ? day[picked.half].state : null;

  return (
    <div className={turf.deskPage}>
      <Back href={back.href}>{back.label}</Back>
      <div className={order.titleRow}>
        <h1 className={order.title}>{calendar?.venue.name ?? venue?.name ?? "Calendar"}</h1>
        {venue && !venue.owner && <Tag>Team</Tag>}
      </div>

      <div className={turf.dayNav}>
        <Button variant="secondary" icon={<Icon name="arrow-left" size={16} />} aria-label="Month before" onClick={() => goTo(addMonths(month, -1))} />
        <strong aria-live="polite">{monthText(month)}</strong>
        <Button variant="secondary" icon={<Icon name="arrow-right" size={16} />} aria-label="Next month" onClick={() => goTo(addMonths(month, 1))} />
        {month !== thisMonth && (
          <Button variant="ghost" onClick={() => goTo(thisMonth)}>
            This month
          </Button>
        )}
      </div>

      {loaded.error && !calendar ? (
        forbidden ? (
          <Empty title="You can’t see this calendar">
            <p>Only the owner and team members allowed to see bookings can open it.</p>
          </Empty>
        ) : (
          <div className={social.failed} role="alert">
            <p>{formError(loaded.error).message}</p>
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          </div>
        )
      ) : !calendar ? (
        <Skeleton height={320} radius={16} />
      ) : !hall ? (
        <Empty title="No halls yet">
          <p>Add a hall to the venue, with its sessions and prices, and its dates show up here.</p>
        </Empty>
      ) : (
        <>
          {calendar.halls.length > 1 && (
            <div className={shop.chips} role="radiogroup" aria-label="Hall">
              {calendar.halls.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  role="radio"
                  className={shop.subChip}
                  aria-checked={h.id === hall.id}
                  onClick={() => {
                    setHallId(h.id);
                    setPicked(null);
                    setMessage(null);
                  }}
                >
                  {h.name}
                </button>
              ))}
            </div>
          )}
          {hall.status === "paused" && <Notice>{`${hall.name} is paused: customers can’t book it until you turn it back on.`}</Notice>}
          <Totals calendar={calendar} />
          <Month hall={hall} today={today} picked={picked} onPick={onPick} />
          <Legend states={["free", "booked", "held", "blocked"]} />
          {message && (
            <p className={order.small} role="status">
              <Icon name="check" size={14} /> {message}
            </p>
          )}
          {day && picked ? (
            state === "free" ? (
              <FreePanel key={`${hall.id}:${day.date}:${picked.half}`} hall={hall} day={day} half={picked.half} can={can("halls.block")} onDone={done} />
            ) : state === "blocked" ? (
              <BlockedPanel key={`${hall.id}:${day.date}:${picked.half}`} hall={hall} day={day} half={picked.half} can={can("halls.block")} onDone={done} />
            ) : (
              <BookingPanel hall={hall} day={day} half={picked.half} canCancel={can("halls.cancel")} />
            )
          ) : (
            !message && <Notice>Tap a booking to see who it is. Tap a free morning or evening to block it, or a blocked one to free it.</Notice>
          )}
        </>
      )}

      <ul className={order.rows}>
        <li>
          <Link href={`/desk/halls/${id}/bookings`} className={order.row}>
            <span className={order.rowIcon}>
              <Icon name="calendar" size={20} />
            </span>
            <span className={order.rowText}>
              <span className={order.rowTitle}>Bookings</span>
              <span className={order.small}>Upcoming and past, with what each customer has paid</span>
            </span>
            <Icon name="chevron-right" size={18} />
          </Link>
        </li>
        {(!venue || can("halls.visits")) && (
          <li>
            <Link href={`/desk/halls/${id}/visits`} className={order.row}>
              <span className={order.rowIcon}>
                <Icon name="locate" size={20} />
              </span>
              <span className={order.rowText}>
                <span className={order.rowTitle}>Site visits</span>
                <span className={order.small}>Customers asking to see the venue before booking</span>
              </span>
              <Icon name="chevron-right" size={18} />
            </Link>
          </li>
        )}
      </ul>
      {venues.error != null && !venue && <Notice>{`Couldn’t check what you can do here: ${formError(venues.error).message}`}</Notice>}
    </div>
  );
}
