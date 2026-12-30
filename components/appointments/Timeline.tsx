"use client";

import { memo, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui";
import { LOOK, useStable } from "@/components/turf/booking";
import type { Board, BoardBlock, BoardBooking, BoardStaff } from "@/lib/api/appointments";
import { clockOf, clockText, rangeText } from "@/lib/appointments";
import styles from "@/components/turf/turf.module.css";

const QUARTER = 15;
const QUARTER_MS = QUARTER * 60_000;
/** A quarter hour is narrow; a 30-minute appointment is two of them, wide enough for a first name. */
const COLUMN_PX = 30;
const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

export type Segment =
  | { kind: "free"; startAt: string; endAt: string; start: string; end: string; past: boolean }
  | { kind: "booking"; booking: BoardBooking; start: string; end: string; past: boolean }
  | { kind: "block"; block: BoardBlock; start: string; end: string; past: boolean };
type Look = "free" | "booked" | "arrived" | "held" | "blocked";

/** Someone who sees several customers at once gets a row for each; blocked time is on every row. */
export const seatRows = (staff: readonly BoardStaff[]): BoardStaff[] =>
  staff.flatMap((p) => {
    const seats = Math.max(p.seats ?? 1, ...p.bookings.map((b) => b.seat ?? 1));
    if (seats === 1) return [p];
    return Array.from({ length: seats }, (_, i) => ({ ...p, id: `${p.id}~${i + 1}`, name: `${p.name} · ${i + 1} of ${seats}`, bookings: p.bookings.filter((b) => (b.seat ?? 1) === i + 1) }));
  });

/** The person a row from `seatRows` belongs to. */
export const personOfRow = (rowId: string) => rowId.split("~")[0]!;

/** One person's day in order: each appointment and block as it is, and every free quarter hour of their window between them. */
export function segmentsOf(person: BoardStaff, now: number): Segment[] {
  const taken: Segment[] = [
    ...person.bookings.map((b): Segment => ({ kind: "booking", booking: b, start: clockOf(b.startAt), end: clockOf(b.endAt, true), past: Date.parse(b.endAt) <= now })),
    ...person.blocks.map((b): Segment => ({ kind: "block", block: b, start: clockOf(b.startAt), end: clockOf(b.endAt, true), past: Date.parse(b.endAt) <= now })),
  ];
  const free: Segment[] = [];
  if (person.window) {
    const from = Date.parse(person.window.startAt);
    const to = Date.parse(person.window.endAt);
    for (let at = from; at < to; at += QUARTER_MS) {
      const startAt = new Date(at).toISOString();
      const start = clockOf(startAt);
      const m = minutes(start);
      if (taken.some((t) => minutes(t.start) <= m && m < minutes(t.end))) continue;
      const endAt = new Date(at + QUARTER_MS).toISOString();
      free.push({ kind: "free", startAt, endAt, start, end: clockOf(endAt, true), past: at < now });
    }
  }
  return [...taken, ...free].sort((a, b) => minutes(a.start) - minutes(b.start));
}

export const segmentKey = (s: Segment) => (s.kind === "booking" ? s.booking.id : s.kind === "block" ? `block:${s.block.startAt}` : s.startAt);

function lookOf(s: Segment): Look {
  if (s.kind === "free") return "free";
  if (s.kind === "block") return "blocked";
  if (s.booking.status === "awaiting_payment") return "held";
  return s.booking.arrival === "arrived" ? "arrived" : "booked";
}

/** What a cell says under its icon: who booked it, or the block's note. Free quarters only show their icon. */
function cellText(s: Segment): string {
  if (s.kind === "free") return "";
  if (s.kind === "block") return s.block.note || "Blocked";
  if (s.booking.status === "awaiting_payment") return "Paying";
  if (s.booking.arrival === "no_show") return "No-show";
  return (s.booking.patient?.name ?? s.booking.customerName).split(" ")[0] ?? "Booked";
}

/** Free quarters that have passed can't be blocked, so they do nothing. */
const tappable = (s: Segment) => !s.past || s.kind === "booking";

const Cell = memo(function Cell({
  person,
  segment,
  row,
  column,
  span,
  selected,
  onTap,
}: {
  person: BoardStaff;
  segment: Segment;
  row: number;
  column: number;
  span: number;
  selected: boolean;
  onTap: (staffId: string, segment: Segment) => void;
}) {
  const look = lookOf(segment);
  const text = cellText(segment);
  const active = tappable(segment);
  const detail = segment.kind === "booking" ? `, ${segment.booking.services.join(", ")}` : "";
  return (
    <button
      type="button"
      data-cell
      data-row={row}
      data-col={column}
      className={styles.cell}
      data-state={look}
      data-past={segment.past || undefined}
      style={{ gridRow: row, gridColumn: `${column} / span ${span}` }}
      aria-pressed={active ? selected : undefined}
      aria-disabled={!active || undefined}
      aria-label={`${person.name}, ${rangeText(segment.start, segment.end)}, ${LOOK[look].label}${text ? `, ${text}` : ""}${detail}${segment.past ? ", past" : ""}`}
      title={segment.kind === "booking" ? segment.booking.services.join(", ") : undefined}
      onClick={() => active && onTap(person.id, segment)}
    >
      <Icon name={LOOK[look].icon} size={14} />
      {text && <span>{text}</span>}
    </button>
  );
});

/** Left and right walk the cells in order; up and down go to the nearest cell of the next person who has any. */
function onBoardKeys(e: KeyboardEvent<HTMLDivElement>) {
  const current = document.activeElement as HTMLElement | null;
  if (!current?.dataset.cell) return;
  const cells = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-cell]")];
  const at = cells.indexOf(current as HTMLButtonElement);
  const row = Number(current.dataset.row);
  const col = Number(current.dataset.col);
  let next: HTMLButtonElement | undefined;
  if (e.key === "ArrowRight") next = cells[at + 1];
  else if (e.key === "ArrowLeft") next = cells[at - 1];
  else if (e.key === "Home") next = cells.find((c) => Number(c.dataset.row) === row);
  else if (e.key === "End") next = cells.filter((c) => Number(c.dataset.row) === row).at(-1);
  else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const step = e.key === "ArrowDown" ? 1 : -1;
    const rows = new Set(cells.map((c) => Number(c.dataset.row)));
    let target = row + step;
    while (!rows.has(target) && target > 1 && target < 1000) target += step;
    const inRow = cells.filter((c) => Number(c.dataset.row) === target);
    next = inRow.reduce<HTMLButtonElement | undefined>((best, c) => (!best || Math.abs(Number(c.dataset.col) - col) < Math.abs(Number(best.dataset.col) - col) ? c : best), undefined);
  } else return;
  if (!next) return;
  e.preventDefault();
  next.focus();
}

/**
 * One day of a salon or clinic: stylists or doctors down the side, quarter hours across. Each appointment and block is
 * one button spanning its time; each free quarter hour is its own button, so a stretch of them can be blocked together.
 */
export function Timeline({
  board,
  rows,
  staffWord,
  isSelected,
  onTap,
}: {
  board: Board;
  /** Each person's segments, in the board's order. */
  rows: Segment[][];
  staffWord: string;
  isSelected: (staffId: string, segment: Segment) => boolean;
  onTap: (staffId: string, segment: Segment) => void;
}) {
  const tap = useStable(onTap);
  const all = rows.flat();
  const first = all.length ? Math.min(...all.map((s) => minutes(s.start))) : 9 * 60;
  const last = all.length ? Math.max(...all.map((s) => minutes(s.end))) : 20 * 60;
  const start = Math.floor(first / 60) * 60;
  const columns = Math.max(1, Math.ceil((last - start) / QUARTER));
  const heads = Array.from({ length: Math.ceil(columns / 4) }, (_, i) => start + i * 60);

  if (!board.staff.length) return <p className={styles.slotPrice}>{`No ${staffWord}s here yet.`}</p>;

  return (
    <div className={styles.boardWrap} tabIndex={-1}>
      <div
        className={styles.board}
        role="group"
        aria-label="People and times. Use the arrow keys to move between cells."
        style={{ gridTemplateColumns: `112px repeat(${columns}, ${COLUMN_PX}px)` }}
        onKeyDown={onBoardKeys}
      >
        <span className={styles.corner} style={{ gridRow: 1, gridColumn: 1 }}>
          {staffWord}
        </span>
        {heads.map((m, i) => (
          <span key={m} className={styles.colHead} style={{ gridRow: 1, gridColumn: `${i * 4 + 2} / span 4` }} aria-hidden>
            {clockText(`${String((m / 60) % 24).padStart(2, "0")}:00`)}
          </span>
        ))}
        {board.staff.map((person, r) => {
          const row = r + 2;
          const segments = rows[r] ?? [];
          return (
            <PersonRow key={person.id} person={person} segments={segments} row={row} start={start} columns={columns} isSelected={isSelected} onTap={tap} />
          );
        })}
      </div>
    </div>
  );
}

function PersonRow({
  person,
  segments,
  row,
  start,
  columns,
  isSelected,
  onTap,
}: {
  person: BoardStaff;
  segments: Segment[];
  row: number;
  start: number;
  columns: number;
  isSelected: (staffId: string, segment: Segment) => boolean;
  onTap: (staffId: string, segment: Segment) => void;
}) {
  return (
    <>
      <span className={styles.rowHead} style={{ gridRow: row, gridColumn: 1 }}>
        <strong>{person.name}</strong>
        <span>{person.status === "paused" ? "Paused" : person.window ? rangeText(person.window.open, person.window.close) : "Day off"}</span>
      </span>
      {segments.length ? (
        segments.map((s) => {
          const from = minutes(s.start);
          return (
            <Cell
              key={segmentKey(s)}
              person={person}
              segment={s}
              row={row}
              column={2 + (from - start) / QUARTER}
              span={Math.max(1, (minutes(s.end) - from) / QUARTER)}
              selected={isSelected(person.id, s)}
              onTap={onTap}
            />
          );
        })
      ) : (
        <span className={styles.closed} style={{ gridRow: row, gridColumn: `2 / span ${columns}` }}>
          {person.status === "paused" ? "Not taking bookings" : "Not in this day"}
        </span>
      )}
    </>
  );
}
