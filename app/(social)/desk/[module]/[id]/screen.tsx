"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button, Icon, Input, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { deskBack, useApptDesk } from "@/components/appointments/desk";
import { personOfRow, seatRows, segmentKey, segmentsOf, Timeline, type Segment } from "@/components/appointments/Timeline";
import { Legend } from "@/components/turf/booking";
import { useActionKey } from "@/components/turf/desk";
import { formError } from "@/lib/api/account";
import { blockTime, markArrival, placeBoard, unblockTime, type ApptModule, type Board, type BoardStaff } from "@/lib/api/appointments";
import { ApiError } from "@/lib/api/client";
import { addDays, APPT_STATUS, capital, clockOf, clockText, dayLong, istToday, minutesText, patientText, rangeText, WORDS, type ApptAction } from "@/lib/appointments";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";
import styles from "@/components/turf/turf.module.css";

/** Customers book while you look, so the board refreshes this often while the tab is open. */
const REFRESH_MS = 60_000;
const HOUR = 3_600_000;

interface Selection {
  staffId: string;
  kind: Segment["kind"];
  /** Free quarter hours by their start, or the one appointment or block. */
  keys: string[];
}

type Free = Extract<Segment, { kind: "free" }>;

/** Free quarters `a` to `b` of one person, when every quarter between them is free. */
function freeRun(segments: Segment[], a: string, b: string): string[] | null {
  const free = segments.filter((s): s is Free => s.kind === "free");
  const [from, to] = a < b ? [a, b] : [b, a];
  const run = free.filter((s) => s.startAt >= from && s.startAt <= to);
  const joined = run.every((s, i) => i === 0 || run[i - 1]!.endAt === s.startAt);
  return joined && run.length && run[0]!.startAt === from && run.at(-1)!.startAt === to ? run.map((s) => s.startAt) : null;
}

function Notice({ children }: { children: string }) {
  return <p className={order.faint}>{children}</p>;
}

function BlockPanel({ module, person, quarters, can, onDone }: { module: ApptModule; person: BoardStaff; quarters: Free[]; can: boolean; onDone: (message: string) => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const first = quarters[0]!;
  const last = quarters.at(-1)!;
  const span = quarters.length * 15;
  const block = async () => {
    const body = { staffId: person.id, startAt: first.startAt, endAt: last.endAt, ...(note.trim() ? { note: note.trim() } : {}) };
    setBusy(true);
    setFailure(null);
    try {
      await blockTime(module, body, key.keyFor(JSON.stringify(body)));
      key.settle();
      onDone(`Blocked ${minutesText(span)} for ${person.name}.`);
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={styles.deskPanel} aria-label="Block time">
      <h2>{`${person.name} · ${rangeText(first.start, last.end)}`}</h2>
      <span className={order.small}>{`${minutesText(span)} free. Tap the free time next to it to block more together.`}</span>
      {can ? (
        <>
          <Input label="Note for your team (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Like “Lunch”, “Leave” or “Walk-in”" />
          {failure && (
            <p className={order.error} role="alert">
              {failure}
            </p>
          )}
          <div className={order.actions}>
            <Button icon={<Icon name="lock" size={16} />} loading={busy} onClick={() => void block()}>
              {`Block ${minutesText(span)}`}
            </Button>
          </div>
          <Notice>{`No one can book ${person.name} then. Unblock it any time.`}</Notice>
        </>
      ) : (
        <Notice>You can’t block time here. Ask the owner to allow it.</Notice>
      )}
    </section>
  );
}

function UnblockPanel({ module, person, segment, can, onDone }: { module: ApptModule; person: BoardStaff; segment: Extract<Segment, { kind: "block" }>; can: boolean; onDone: (message: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const { block } = segment;
  const note = [block.note, block.by && `by ${block.by}`].filter(Boolean).join(", ");
  const unblock = async () => {
    const body = { staffId: person.id, startAt: block.startAt, endAt: block.endAt };
    setBusy(true);
    setFailure(null);
    try {
      await unblockTime(module, body, key.keyFor(JSON.stringify(body)));
      key.settle();
      onDone(`Unblocked ${rangeText(segment.start, segment.end)} for ${person.name}.`);
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={styles.deskPanel} aria-label="Blocked time">
      <h2>{`${person.name} · ${rangeText(segment.start, segment.end)}`}</h2>
      <span className={order.small}>{`Blocked${note ? `: ${note}` : ""}`}</span>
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
        <Notice>You can’t unblock time here. Ask the owner to allow it.</Notice>
      )}
    </section>
  );
}

function BookingPanel({
  module,
  person,
  segment,
  can,
  onDone,
}: {
  module: ApptModule;
  person: BoardStaff;
  segment: Extract<Segment, { kind: "booking" }>;
  can: (action: ApptAction) => boolean;
  onDone: (message: string) => void;
}) {
  const [busy, setBusy] = useState<"arrived" | "no_show" | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const b = segment.booking;
  const now = Date.now();
  const start = Date.parse(b.startAt);
  const until = Date.parse(b.endAt) + 24 * HOUR;
  const held = b.status === "awaiting_payment";
  const canArrive = !held && b.arrival !== "arrived" && now >= start - HOUR / 2 && now <= until;
  const canNoShow = !held && b.arrival !== "no_show" && now >= start && now <= until;
  const status = APPT_STATUS[b.status];
  const who = b.patient ? patientText(b.patient) : b.customerName;

  const mark = async (next: "arrived" | "no_show") => {
    setBusy(next);
    setFailure(null);
    try {
      await markArrival(module, b.id, next, key.keyFor(`${b.id}:${next}`));
      key.settle();
      onDone(next === "arrived" ? `${b.patient?.name ?? b.customerName} marked as arrived.` : `${b.patient?.name ?? b.customerName} marked as not turned up.`);
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className={styles.deskPanel} aria-label="Appointment">
      <div className={order.titleRow}>
        <h2>{held ? "Someone is paying" : who}</h2>
        <Tag tone={b.arrival === "arrived" ? "success" : b.arrival === "no_show" ? "danger" : status.tone}>
          {b.arrival === "arrived" ? "Arrived" : b.arrival === "no_show" ? "Didn’t turn up" : status.label}
        </Tag>
      </div>
      <span className={order.small}>{`${person.name} · ${rangeText(segment.start, segment.end)} · #${b.orderNo}`}</span>
      <span className={order.small}>{b.services.join(", ")}</span>
      {b.patient && !held && b.patient.name !== b.customerName && <span className={order.faint}>{`Booked by ${b.customerName}`}</span>}
      {held && b.payBy && <Notice>{`The time is held while they pay, until ${clockText(clockOf(b.payBy))}. It frees up if they don’t.`}</Notice>}
      {b.customerPhone && (
        <a className={order.small} href={`tel:${b.customerPhone}`}>
          <Icon name="phone" size={14} /> {b.customerPhone}
        </a>
      )}
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      {!held && (
        <div className={order.actions}>
          {can("arrivals") && (
            <>
              <Button icon={<Icon name="check" size={16} />} loading={busy === "arrived"} disabled={!canArrive || !!busy} onClick={() => void mark("arrived")}>
                Arrived
              </Button>
              <Button variant="secondary" loading={busy === "no_show"} disabled={!canNoShow || !!busy} onClick={() => void mark("no_show")}>
                Didn’t turn up
              </Button>
            </>
          )}
          <Link className={order.small} href={`/desk/${module}/bookings/${b.id}`}>
            {can("cancel") ? "Open appointment or cancel it" : "Open appointment"}
          </Link>
        </div>
      )}
      {!held && can("arrivals") && !canArrive && !canNoShow && (
        <Notice>{now < start - HOUR / 2 ? "You can mark arrival from 30 minutes before the appointment." : "Arrival can be marked until a day after the appointment."}</Notice>
      )}
    </section>
  );
}

function Totals({ board }: { board: Board }) {
  const t = board.totals;
  return (
    <div className={styles.totals} role="status">
      <Tag>{`${t.booked} booked`}</Tag>
      {t.arrived > 0 && <Tag tone="success">{`${t.arrived} arrived`}</Tag>}
      {t.noShow > 0 && <Tag tone="danger">{`${t.noShow} didn’t turn up`}</Tag>}
      {t.blockedMinutes > 0 && <Tag>{`${minutesText(t.blockedMinutes)} blocked`}</Tag>}
    </div>
  );
}

/**
 * A salon's or clinic's day for its owner and team: every stylist's or doctor's appointments, blocks and free time. Tap
 * an appointment to see who and mark them arrived, tap free time to block it, tap a block to free it. What each person
 * can do comes from the team permissions. Same as the app.
 */
export function ApptBoardScreen({ module, id, date: initialDate }: { module: ApptModule; id: string; date?: string }) {
  const words = WORDS[module];
  const { places, place, can } = useApptDesk(module, id);
  const [date, setDate] = useState(() => (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : istToday()));
  const [selection, setSelection] = useState<Selection | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const loaded = useLoad(() => placeBoard(module, id, date), `${id}:${date}`);
  const loadedBoard = loaded.data?.date === date ? loaded.data : null;
  const board = useMemo(() => (loadedBoard ? { ...loadedBoard, staff: seatRows(loadedBoard.staff) } : null), [loadedBoard]);
  const { reload } = loaded;
  const back = deskBack(module, place, id);
  const today = istToday();
  const rows = useMemo(() => {
    const now = Date.now();
    return board ? board.staff.map((p) => segmentsOf(p, now)) : [];
  }, [board]);

  useEffect(() => {
    window.history.replaceState(null, "", date === today ? `/desk/${module}/${id}` : `/desk/${module}/${id}?date=${date}`);
  }, [module, id, date, today]);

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
    setDate(next);
    setSelection(null);
    setMessage(null);
  };

  const onTap = (staffId: string, segment: Segment) => {
    const key = segmentKey(segment);
    setMessage(null);
    setSelection((current) => {
      if (segment.kind !== "free" || !current || current.staffId !== staffId || current.kind !== "free") {
        return current?.staffId === staffId && current.keys.length === 1 && current.keys[0] === key ? null : { staffId, kind: segment.kind, keys: [key] };
      }
      const at = current.keys.indexOf(key);
      if (at >= 0) {
        const keys = at === 0 ? current.keys.slice(1) : current.keys.slice(0, at);
        return keys.length ? { ...current, keys } : null;
      }
      const segments = rows[board?.staff.findIndex((p) => p.id === staffId) ?? -1] ?? [];
      const lo = [current.keys[0]!, key].sort()[0]!;
      const hi = [current.keys.at(-1)!, key].sort().at(-1)!;
      return { ...current, keys: freeRun(segments, lo, hi) ?? [key] };
    });
  };

  const isSelected = (staffId: string, segment: Segment) => selection?.staffId === staffId && selection.keys.includes(segmentKey(segment));

  const at = selection && board ? board.staff.findIndex((p) => p.id === selection.staffId) : -1;
  const person = at >= 0 ? loadedBoard!.staff.find((p) => p.id === personOfRow(board!.staff[at]!.id)) : undefined;
  const picked = person ? rows[at]!.filter((s) => s.kind === selection!.kind && selection!.keys.includes(segmentKey(s))) : [];

  const done = (text: string) => {
    setSelection(null);
    setMessage(text);
    reload();
  };

  const forbidden = loaded.error instanceof ApiError && (loaded.error.status === 403 || loaded.error.status === 404);

  return (
    <div className={styles.deskPage}>
      <Back href={back.href}>{back.label}</Back>
      <div className={order.titleRow}>
        <h1 className={order.title}>{board?.place.name ?? place?.name ?? "Board"}</h1>
        {place && !place.owner && <Tag>Team</Tag>}
      </div>

      <div className={styles.dayNav}>
        <Button variant="secondary" icon={<Icon name="arrow-left" size={16} />} aria-label="Day before" onClick={() => goTo(addDays(date, -1))} />
        <input type="date" aria-label="Day" value={date} onChange={(e) => e.target.value && goTo(e.target.value)} />
        <Button variant="secondary" icon={<Icon name="arrow-right" size={16} />} aria-label="Next day" onClick={() => goTo(addDays(date, 1))} />
        {date !== today && (
          <Button variant="ghost" onClick={() => goTo(today)}>
            Today
          </Button>
        )}
        <span className={order.small} aria-live="polite">
          {date === today ? `Today, ${dayLong(date)}` : dayLong(date)}
        </span>
      </div>

      {loaded.error && !board ? (
        forbidden ? (
          <Empty title="You can’t see this board">
            <p>Only the owner and team members allowed to see appointments can open it.</p>
          </Empty>
        ) : (
          <div className={social.failed} role="alert">
            <p>{formError(loaded.error).message}</p>
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          </div>
        )
      ) : !board ? (
        <Skeleton height={240} radius={16} />
      ) : (
        <>
          <Totals board={board} />
          <Timeline board={board} rows={rows} staffWord={capital(words.staff)} isSelected={isSelected} onTap={onTap} />
          <Legend states={["free", "booked", "arrived", "held", "blocked"]} />
          {message && (
            <p className={order.small} role="status">
              <Icon name="check" size={14} /> {message}
            </p>
          )}
          {person && picked.length > 0 ? (
            selection!.kind === "free" ? (
              <BlockPanel key={`${person.id}:free`} module={module} person={person} quarters={picked as Free[]} can={can("block")} onDone={done} />
            ) : picked[0]!.kind === "block" ? (
              <UnblockPanel key={segmentKey(picked[0]!)} module={module} person={person} segment={picked[0]!} can={can("block")} onDone={done} />
            ) : picked[0]!.kind === "booking" ? (
              <BookingPanel key={segmentKey(picked[0]!)} module={module} person={person} segment={picked[0]!} can={can} onDone={done} />
            ) : null
          ) : (
            !message && <Notice>Tap an appointment to see who it is. Tap free time to block it, or a block to free it.</Notice>
          )}
        </>
      )}

      <ul className={order.rows}>
        <li>
          <Link href={`/desk/${module}/${id}/queue`} className={order.row}>
            <span className={order.rowIcon}>
              <Icon name="users" size={20} />
            </span>
            <span className={order.rowText}>
              <span className={order.rowTitle}>Today’s token queue</span>
              <span className={order.small}>Walk-ins, call next, and a waiting room screen</span>
            </span>
            <Icon name="chevron-right" size={18} />
          </Link>
        </li>
        <li>
          <Link href={`/desk/${module}/${id}/bookings`} className={order.row}>
            <span className={order.rowIcon}>
              <Icon name="calendar" size={20} />
            </span>
            <span className={order.rowText}>
              <span className={order.rowTitle}>Appointments</span>
              <span className={order.small}>{`Upcoming and past, with each ${words.customer}’s details`}</span>
            </span>
            <Icon name="chevron-right" size={18} />
          </Link>
        </li>
      </ul>
      {places.error != null && !place && <Notice>{`Couldn’t check what you can do here: ${formError(places.error).message}`}</Notice>}
      {board && selection && picked.length === 0 && <Notice>That time changed since you tapped it. Tap it again.</Notice>}
    </div>
  );
}
