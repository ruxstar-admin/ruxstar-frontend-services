import { dayName, lastDays } from "@/lib/vendor-money";
import type { Business, TrendsFilter } from "@/lib/api/admin";

/** The console's Growth page. The app has the same words, periods and charts. */

export const GROWTH_PERIODS = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "365", label: "Last 12 months" },
  { value: "custom", label: "Choose dates" },
] as const;
export type GrowthPeriod = (typeof GROWTH_PERIODS)[number]["value"];

export const MOST_DAYS = 366;
/** Longer than this and each point is a week. */
const DAILY_UP_TO = 92;
const DAY_MS = 86_400_000;

/** What someone last looked at, kept in this browser for each account. */
export interface GrowthView {
  period: GrowthPeriod;
  from?: string;
  to?: string;
  module?: Business["module"];
  city?: string;
}
export const FIRST_VIEW: GrowthView = { period: "30" };

const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);

/** A saved view, or the first one when it can't be read. */
export function parseView(saved: string | null, modules: readonly string[]): GrowthView {
  try {
    const v = JSON.parse(saved ?? "null") as Record<string, unknown> | null;
    if (!v || !GROWTH_PERIODS.some((p) => p.value === v.period)) return FIRST_VIEW;
    return {
      period: v.period as GrowthPeriod,
      from: text(v.from),
      to: text(v.to),
      module: modules.includes(v.module as string) ? (v.module as Business["module"]) : undefined,
      city: text(v.city),
    };
  } catch {
    return FIRST_VIEW;
  }
}

/** What to ask for, or what is wrong with the chosen dates. */
export function growthQuery(view: GrowthView, now = new Date()): { query?: TrendsFilter; problem?: string } {
  const { from, to } = view.period === "custom" ? view : lastDays(Number(view.period), now);
  if (!from || !to) return { problem: "Choose both dates." };
  if (from > to) return { problem: "The end date is before the start date." };
  if ((Date.parse(to) - Date.parse(from)) / DAY_MS + 1 > MOST_DAYS) return { problem: "Choose at most a year." };
  return { query: { from, to, ...(view.module ? { module: view.module } : {}), ...(view.city ? { city: view.city } : {}) } };
}

/** One point for each day, or for each week of a long range. The first week may be short, so the last one is always whole. */
export function pointsOf(days: string[]): { label: string; at: number[] }[] {
  if (days.length <= DAILY_UP_TO) return days.map((day, i) => ({ label: dayName(day), at: [i] }));
  const out: { label: string; at: number[] }[] = [];
  for (let end = days.length; end > 0; end -= 7) {
    const start = Math.max(0, end - 7);
    const at = Array.from({ length: end - start }, (_, i) => start + i);
    out.unshift({ label: at.length === 1 ? dayName(days[start]!) : `${dayName(days[start]!)} to ${dayName(days[end - 1]!)}`, at });
  }
  return out;
}

export const sumAt = (values: number[], at: number[]) => at.reduce((sum, i) => sum + (values[i] ?? 0), 0);

export const cityLabel = (city: string) => city.replace(/\b\w/g, (l) => l.toUpperCase());

/** The list behind a total, with the same filters. */
export function listHref(list: "users" | "businesses", query: TrendsFilter) {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  if (query.city) params.set("city", query.city);
  if (query.module) params.set("module", query.module);
  return `/admin/${list}?${params}`;
}
