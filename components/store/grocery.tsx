"use client";

import { useEffect, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { Fact } from "@/components/stays/pieces";
import { formError } from "@/lib/api/account";
import { groceryCategories, grocerySlots, type GroceryCategory, type GroceryStoreInfo, type OpenSlot, type SlotChoice, type SlotsView } from "@/lib/api/store";
import { clockText, minutesText, plural, slotDayText, windowText } from "@/lib/store";
import order from "@/components/shop/order.module.css";
import styles from "./store.module.css";

let aisles: Promise<GroceryCategory[]> | null = null;

/** The aisles, loaded once a visit. Null until they arrive, or when `enabled` is false. */
export function useGroceryCategories(enabled = true): GroceryCategory[] | null {
  const [list, setList] = useState<GroceryCategory[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    aisles ??= groceryCategories().catch((err: unknown) => {
      aisles = null;
      throw err;
    });
    aisles.then(
      (l) => live && setList(l),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [enabled]);
  return enabled ? list : null;
}

export const aisleLabel = (categories: GroceryCategory[] | null, key: string | undefined) => (key ? (categories?.find((c) => c.key === key)?.label ?? null) : null);

/** All, then each aisle: the store page's product filter. */
export function AisleChips({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const categories = useGroceryCategories();
  if (!categories?.length) return null;
  return (
    <ul className={styles.aisles} aria-label="Aisles">
      {[{ key: "", label: "All" }, ...categories].map((c) => (
        <li key={c.key || "all"}>
          <button type="button" className={styles.value} aria-pressed={value === c.key} onClick={() => onChange(c.key)}>
            {c.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** When it delivers, for the store page: as soon as possible and its hours, and the delivery windows. */
export function GroceryFacts({ info, delivery }: { info: GroceryStoreInfo; delivery: boolean }) {
  if (!delivery) return null;
  const asap = info.asap ? `As soon as possible, ${clockText(info.hours.from)} – ${clockText(info.hours.to)}${info.asapNow ? " · open now" : ""}` : null;
  const windows =
    info.slots > 0
      ? `${plural(info.slots, "delivery window")} a week${info.cutoffMinutes > 0 ? `, booked ${minutesText(info.cutoffMinutes)} before it starts` : ""}`
      : null;
  if (!asap && !windows) return null;
  return <Fact icon="clock" title={asap ?? windows!} detail={asap ? windows : null} />;
}

const choiceKey = (c: SlotChoice | null) => (!c ? "" : c.kind === "asap" ? "asap" : `${c.date}|${c.slotId}`);

/**
 * Delivery: as soon as possible, or a window in the next few days with how many orders it still takes. Full and closed
 * windows can't be picked. Bump `reloadKey` to fetch them again, after a window filled up at the last moment.
 */
export function SlotPicker({
  storeId,
  value,
  onChange,
  reloadKey = 0,
  error,
}: {
  storeId: string;
  value: SlotChoice | null;
  onChange: (choice: SlotChoice | null) => void;
  reloadKey?: number;
  error?: string;
}) {
  const [view, setView] = useState<SlotsView | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    grocerySlots(storeId).then(
      (v) => {
        if (!live) return;
        setView(v);
        setFailed(null);
      },
      (err: unknown) => live && setFailed(err),
    );
    return () => {
      live = false;
    };
  }, [storeId, reloadKey, attempt]);

  // A pick that is no longer open is dropped, so the customer picks again.
  useEffect(() => {
    if (!view || !value) return;
    const still = value.kind === "asap" ? view.asap.offered && view.asap.now : view.slots.some((s) => s.slotId === value.slotId && s.date === value.date && s.left > 0);
    if (!still) onChange(null);
  }, [view, value, onChange]);

  if (failed && !view) {
    return (
      <div className={order.news} role="alert">
        <p className={order.small}>{formError(failed).message}</p>
        <Button variant="secondary" icon={<Icon name="refresh" size={16} />} onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </Button>
      </div>
    );
  }
  if (!view) return <p className={order.faint}>Loading delivery times…</p>;

  const days = new Map<string, OpenSlot[]>();
  for (const s of view.slots) days.set(s.date, [...(days.get(s.date) ?? []), s]);
  const picked = choiceKey(value);

  return (
    <div className={order.section}>
      {view.asap.offered && (
        <label className={styles.method}>
          <input type="radio" name="slot" checked={picked === "asap"} disabled={!view.asap.now} onChange={() => onChange({ kind: "asap" })} />
          <span className={styles.methodText}>
            <strong>As soon as possible</strong>
            <span className={order.faint}>{view.asap.now ? "The store sends it once it’s packed" : (view.asap.whyNot ?? "Not right now")}</span>
          </span>
          <Icon name="truck" size={20} />
        </label>
      )}
      {[...days].map(([date, slots]) => (
        <div key={date} className={styles.slotDay}>
          <strong className={order.small}>{slotDayText(date)}</strong>
          <div className={styles.slotGrid} role="group" aria-label={`Delivery windows on ${slotDayText(date)}`}>
            {slots.map((s) => {
              const full = s.left <= 0;
              return (
                <button
                  key={s.slotId}
                  type="button"
                  className={styles.slot}
                  aria-pressed={picked === `${s.date}|${s.slotId}`}
                  disabled={full}
                  onClick={() => onChange({ kind: "slot", slotId: s.slotId, date: s.date })}
                >
                  <strong>{windowText(s.start, s.end)}</strong>
                  <span className={order.faint}>{full ? "Full" : s.left <= 3 ? `${s.left} left` : "Open"}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {!view.asap.offered && !view.slots.length && <p className={order.small}>This store has no delivery times open right now. Try pickup, or come back later.</p>}
      {error && (
        <p className={order.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
