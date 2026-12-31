"use client";

import { useEffect, useRef, useState } from "react";
import { ticksFor, xOf, yOf } from "@/lib/vendor-money";
import styles from "@/components/vendor/earnings.module.css";

const HEIGHT = 160;
const LEFT = 64;
const PAD = 8;
/** The line colours of the earnings chart, checked together for colour-blind readers. */
const COLOURS = ["sales", "earnings"] as const;

export interface TrendSeries {
  label: string;
  values: number[];
}

/** One or two lines on one axis. Point at it, or use the arrow keys, for one point's amounts. */
export function TrendChart({ name, labels, series, format, axis }: { name: string; labels: string[]; series: TrendSeries[]; format: (n: number) => string; axis: (n: number) => string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const last = labels.length - 1;
  const ticks = ticksFor(series.flatMap((s) => s.values));
  const plot = Math.max(0, width - LEFT - PAD);
  const x = (i: number) => LEFT + xOf(i, labels.length, plot);
  const y = (value: number) => PAD + yOf(value, ticks, HEIGHT);
  const shown = at === null ? null : Math.min(at, last);
  const near = (clientX: number) => {
    const left = box.current!.getBoundingClientRect().left;
    setAt(Math.max(0, Math.min(last, Math.round(((clientX - left - LEFT) / (plot || 1)) * last))));
  };
  const readout = shown === null ? "The table below has every number." : `${labels[shown]}: ${series.map((s) => `${s.label} ${format(s.values[shown]!)}`).join(", ")}.`;

  return (
    <div>
      <ul className={styles.legend}>
        {series.length > 1
          ? series.map((s, i) => (
              <li key={s.label}>
                <span className={styles.key} data-series={COLOURS[i]} />
                {s.label}
                {shown !== null && <strong>{format(s.values[shown]!)}</strong>}
              </li>
            ))
          : shown !== null && (
              <li>
                <strong>{format(series[0]!.values[shown]!)}</strong>
              </li>
            )}
        {shown !== null && <li className={styles.day}>{labels[shown]}</li>}
      </ul>
      <div
        ref={box}
        className={styles.plot}
        tabIndex={0}
        role="img"
        aria-label={`${name}, ${labels[0]} to ${labels[last]}. ${readout}`}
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
                  {axis(t)}
                </text>
              </g>
            ))}
            <text x={x(0)} y={HEIGHT + PAD + 20} textAnchor={last ? "start" : "middle"} className={styles.axis}>
              {labels[0]!.split(" to ")[0]}
            </text>
            {last > 0 && (
              <text x={x(last)} y={HEIGHT + PAD + 20} textAnchor="end" className={styles.axis}>
                {labels[last]!.split(" to ").at(-1)}
              </text>
            )}
            {shown !== null && <line x1={x(shown)} x2={x(shown)} y1={PAD} y2={HEIGHT + PAD} className={styles.cross} />}
            {series.map((s, i) => (
              <polyline key={s.label} data-series={COLOURS[i]} className={styles.line} points={s.values.map((v, j) => `${x(j)},${y(v)}`).join(" ")} />
            ))}
            {(shown !== null || !last) &&
              series.map((s, i) => <circle key={s.label} data-series={COLOURS[i]} className={styles.dot} cx={x(shown ?? 0)} cy={y(s.values[shown ?? 0]!)} r={5} />)}
          </svg>
        )}
      </div>
    </div>
  );
}
