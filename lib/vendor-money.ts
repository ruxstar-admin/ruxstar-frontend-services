import type { Days } from "@/components/vendor/DateRange";

/** Sales and earnings on the dashboard. The app has the same words and the same chart. */

export const PERIODS = [
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
] as const;

const DAY_MS = 86_400_000;

/** The last `count` days in India, today included. */
export function lastDays(count: number, now = new Date()): Required<Days> {
  const to = now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return { from: new Date(Date.parse(`${to}T00:00:00Z`) - (count - 1) * DAY_MS).toISOString().slice(0, 10), to };
}

export const dayName = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/** Round numbers around the values, zero always one of them: [0, 500, 1000] or [-200, 0, 200, 400]. */
export function ticksFor(values: number[]): number[] {
  const high = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  if (high === low) return [0];
  const rough = (high - low) / 3;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, unit * ([1, 2, 5, 10].find((n) => n * unit >= rough) ?? 10));
  const first = Math.floor(low / step);
  const last = Math.ceil(high / step);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** Rupees for an axis: "₹800", "₹12K", "₹1.5L". Takes paise. */
export function shortMoney(paise: number): string {
  const rupees = paise / 100;
  const size = Math.abs(rupees);
  const text = (n: number) => String(Math.round(n * 10) / 10);
  const value = size >= 100_000 ? `${text(size / 100_000)}L` : size >= 10_000 ? `${text(size / 1000)}K` : size.toLocaleString("en-IN");
  return `${rupees < 0 ? "-" : ""}₹${value}`;
}

/** Where a value sits in a plot, the top being 0. */
export const yOf = (value: number, ticks: number[], height: number) => {
  const low = ticks[0]!;
  const high = ticks[ticks.length - 1]!;
  return high === low ? height : ((high - value) / (high - low)) * height;
};
export const xOf = (i: number, count: number, width: number) => (count < 2 ? width / 2 : (i / (count - 1)) * width);

/** The next money to become available, leaving out what waits for a problem to be settled. */
export const nextMoney = <T extends { availableAt: string; held: boolean }>(upcoming: T[]): T | undefined =>
  upcoming.filter((u) => !u.held).sort((a, b) => a.availableAt.localeCompare(b.availableAt))[0];
