"use client";

import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/api/shops";
import type { Earnings } from "@/lib/api/vendor-dashboard";
import { dayName, shortMoney, ticksFor, xOf, yOf } from "@/lib/vendor-money";
import styles from "./earnings.module.css";

const HEIGHT = 180;
const LEFT = 52;
const PAD = 8;

const SERIES = [
  { key: "sales", label: "Sales" },
  { key: "earnings", label: "Your earnings" },
] as const;

/** Two lines over the days, on one rupee axis. Point at it, or use the arrow keys, for one day's amounts. */
export function EarningsChart({ days }: { days: Earnings["days"] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const ticks = ticksFor(days.flatMap((d) => [d.sales, d.earnings]));
  const plot = Math.max(0, width - LEFT - PAD);
  const x = (i: number) => LEFT + xOf(i, days.length, plot);
  const y = (value: number) => PAD + yOf(value, ticks, HEIGHT);
  const last = days.length - 1;
  const shown = at === null ? null : days[Math.min(at, last)]!;
  const near = (clientX: number) => {
    const left = box.current!.getBoundingClientRect().left;
    setAt(Math.max(0, Math.min(last, Math.round(((clientX - left - LEFT) / (plot || 1)) * last))));
  };

  return (
    <div>
      <ul className={styles.legend}>
        {SERIES.map((s) => (
          <li key={s.key}>
            <span className={styles.key} data-series={s.key} />
            {s.label}
            {shown && <strong>{money(shown[s.key])}</strong>}
          </li>
        ))}
        {shown && <li className={styles.day}>{dayName(shown.day)}</li>}
      </ul>
      <div
        ref={box}
        className={styles.plot}
        tabIndex={0}
        role="img"
        aria-label={`Sales and earnings from ${dayName(days[0]!.day)} to ${dayName(days[last]!.day)}. ${shown ? `${dayName(shown.day)}: sales ${money(shown.sales)}, earnings ${money(shown.earnings)}.` : "The table below has every amount."}`}
        onPointerMove={(e) => near(e.clientX)}
        onPointerDown={(e) => near(e.clientX)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          setAt((i) => Math.max(0, Math.min(last, i === null ? last : i + (e.key === "ArrowLeft" ? -1 : 1))));
        }}
      >
        {width > 0 && (
          <svg width={width} height={HEIGHT + PAD + 24} aria-hidden>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={LEFT} x2={LEFT + plot} y1={y(t)} y2={y(t)} className={styles.grid} />
                <text x={LEFT - 8} y={y(t) + 4} textAnchor="end" className={styles.axis}>
                  {shortMoney(t)}
                </text>
              </g>
            ))}
            <text x={x(0)} y={HEIGHT + PAD + 20} textAnchor={last ? "start" : "middle"} className={styles.axis}>
              {dayName(days[0]!.day)}
            </text>
            {last > 0 && (
              <text x={x(last)} y={HEIGHT + PAD + 20} textAnchor="end" className={styles.axis}>
                {dayName(days[last]!.day)}
              </text>
            )}
            {shown && <line x1={x(at!)} x2={x(at!)} y1={PAD} y2={HEIGHT + PAD} className={styles.cross} />}
            {SERIES.map((s) => (
              <polyline key={s.key} data-series={s.key} className={styles.line} points={days.map((d, i) => `${x(i)},${y(d[s.key])}`).join(" ")} />
            ))}
            {(shown || !last) &&
              SERIES.map((s) => <circle key={s.key} data-series={s.key} className={styles.dot} cx={x(at ?? 0)} cy={y((shown ?? days[0]!)[s.key])} r={5} />)}
          </svg>
        )}
      </div>
    </div>
  );
}
