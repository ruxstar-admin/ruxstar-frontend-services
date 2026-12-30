import type { Metadata } from "next";
import type { TagTone } from "@/components/ui";
import type { CheckinResultKind, Facility, GymCard, GymDetail, GymStatus, Membership, MembershipState, PlanKind, PlanView } from "@/lib/api/gym";
import { money } from "@/lib/api/shops";
import { addDays } from "@/lib/turf";

export { addDays, dayLong, dayShort, directionsUrl, hoursText, rangeText } from "@/lib/turf";
export { dayText, istToday, paiseOf, timeText } from "@/lib/events";

/** The same names as the API's `GET /v1/gym/facilities`. */
export const FACILITY_LABEL: Record<Facility, string> = {
  cardio: "Cardio",
  weights: "Weights",
  crossfit: "CrossFit",
  functional: "Functional training",
  yoga: "Yoga",
  zumba: "Zumba",
  pilates: "Pilates",
  martial_arts: "Martial arts",
  swimming_pool: "Swimming pool",
  steam_sauna: "Steam & sauna",
  personal_training: "Personal training",
  diet_counselling: "Diet counselling",
  lockers: "Lockers",
  showers: "Showers",
  air_conditioning: "Air conditioning",
  parking: "Parking",
  wifi: "Wi-Fi",
};
export const FACILITIES = Object.keys(FACILITY_LABEL) as Facility[];

export const PLAN_LABEL: Record<PlanKind, string> = {
  month_1: "1 month",
  month_3: "3 months",
  month_6: "6 months",
  month_12: "12 months",
  day_pass: "Day pass",
  trial: "Trial",
};
export const PLAN_KINDS = Object.keys(PLAN_LABEL) as PlanKind[];
const MONTHS: Partial<Record<PlanKind, number>> = { month_1: 1, month_3: 3, month_6: 6, month_12: 12 };
export const monthsOf = (kind: PlanKind) => MONTHS[kind] ?? 0;
export const isMonthly = (kind: PlanKind) => monthsOf(kind) > 0;

export const GYM_STATUS: Record<GymStatus, { label: string; tone: TagTone }> = {
  draft: { label: "Draft", tone: "warning" },
  live: { label: "Live", tone: "success" },
  suspended: { label: "Suspended", tone: "danger" },
};
export const STATE_LABEL: Record<MembershipState, { label: string; tone: TagTone }> = {
  awaiting_payment: { label: "Not paid yet", tone: "warning" },
  upcoming: { label: "Starts soon", tone: "neutral" },
  active: { label: "Active", tone: "success" },
  frozen: { label: "Frozen", tone: "neutral" },
  expired: { label: "Ended", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  refunded: { label: "Refunded", tone: "neutral" },
};
/** Green lets them in, amber is in already today, red stays out. */
export const SCAN_OUTCOME: Record<CheckinResultKind, { tone: "success" | "warning" | "danger"; title: string }> = {
  checked_in: { tone: "success", title: "Checked in" },
  already: { tone: "warning", title: "In already today" },
  invalid: { tone: "danger", title: "Not a pass" },
  stale: { tone: "danger", title: "Old pass" },
  other_gym: { tone: "danger", title: "Another gym’s pass" },
  not_paid: { tone: "danger", title: "Not paid" },
  cancelled: { tone: "danger", title: "Cancelled" },
  not_started: { tone: "danger", title: "Not started yet" },
  expired: { tone: "danger", title: "Membership ended" },
  frozen: { tone: "danger", title: "Frozen" },
};

/** The team permissions that open the desk. */
export const GYM_PERMISSIONS = ["gym.members", "gym.checkin", "gym.cancel"] as const;
export type GymPermission = (typeof GYM_PERMISSIONS)[number];

/** The same limits as the API's. */
export const MAX_PHOTOS = 10;
export const MAX_PRICE = 2_00_000_00;
export const MAX_ORDER_TOTAL = 5_00_000_00;

export const plural = (n: number, word: string) => `${n.toLocaleString("en-IN")} ${word}${n === 1 ? "" : "s"}`;

// Days.

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** The same day `n` months on; a day the month doesn't have becomes its last. */
function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const total = m - 1 + n;
  const year = y + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** The last day a plan bought from `start` covers, as the API works it out. */
export function endDateOf(plan: Pick<PlanView, "kind" | "days">, start: string): string {
  const months = monthsOf(plan.kind);
  return months ? addDays(addMonths(start, months), -1) : addDays(start, Math.max(1, plan.days) - 1);
}

/** "12 days left", "Starts in 3 days", "Ends today". */
export function daysLeftText(m: Pick<Membership, "state" | "startDate" | "endDate">, today: string): string | null {
  if (m.state === "upcoming") {
    const wait = daysBetween(today, m.startDate);
    return wait <= 0 ? "Starts today" : wait === 1 ? "Starts tomorrow" : `Starts in ${plural(wait, "day")}`;
  }
  if (m.state !== "active" && m.state !== "frozen") return null;
  const left = daysBetween(today, m.endDate);
  return left <= 0 ? "Ends today" : `${plural(left + 1, "day")} left`;
}

/** The freeze running today or still to come; the member can call it off. */
export const openFreeze = (m: Pick<Membership, "freezes">, today: string) => m.freezes.find((f) => f.days > 0 && !f.endedEarly && f.to >= today) ?? null;

// Prices.

/** "₹1,500 a month", "Day pass ₹200", or nothing on sale. */
export function priceFromText(gym: Pick<GymCard, "monthlyFrom" | "dayPass" | "trial">): string {
  if (gym.monthlyFrom !== null) return `From ${money(gym.monthlyFrom)} a month`;
  if (gym.dayPass !== null) return `Day pass ${money(gym.dayPass)}`;
  if (gym.trial) return gym.trial.price ? `Trial ${money(gym.trial.price)}` : "Free trial";
  return "Not taking members";
}

/** "₹4,500 · ₹1,500 a month", "Free", "₹200 for a day". */
export function planPriceText(p: Pick<PlanView, "kind" | "price" | "perMonth" | "days">): string {
  if (p.kind === "trial") return p.price ? `${money(p.price)} for ${plural(p.days, "day")}` : `Free for ${plural(p.days, "day")}`;
  if (p.kind === "day_pass") return `${money(p.price)} for a day`;
  return p.perMonth !== null && monthsOf(p.kind) > 1 ? `${money(p.price)} · ${money(p.perMonth)} a month` : money(p.price);
}

/** What joining costs, the way the API adds it up: a free trial carries no platform fee. */
export function joinPrice(price: number, discount: number, platformFee: number) {
  const fee = price > 0 ? platformFee : 0;
  return { items: price, discount, platformFee: fee, total: price - discount + fee };
}

// Where things are on the site.

export const gymHref = (id: string) => `/gyms/${id}`;
export const joinHref = (gymId: string, plan?: PlanKind, start?: string) => {
  const q = new URLSearchParams();
  if (plan) q.set("plan", plan);
  if (start) q.set("start", start);
  const qs = q.toString();
  return `/gyms/${gymId}/join${qs ? `?${qs}` : ""}`;
};
export const membershipHref = (id: string) => `/gym-memberships/${id}`;
export const vendorGymHref = (id: string) => `/vendor/gyms/${id}`;
export const deskHref = (gymId: string) => `/desk/gym/${gymId}`;
export const deskMemberHref = (id: string) => `/desk/gym/members/${id}`;

/** "Paid ₹1,500 in cash at the gym", for members added by the desk. */
export function offlineText(o: { paid: number | null; method: "cash" | "upi" | "card" | null }): string {
  const how = o.method === "cash" ? " in cash" : o.method === "upi" ? " by UPI" : o.method === "card" ? " by card" : "";
  return o.paid ? `Paid ${money(o.paid)}${how} at the gym` : `Paid${how} at the gym`;
}

export const isPlanKind = (value: string | undefined): value is PlanKind => !!value && (PLAN_KINDS as string[]).includes(value);
export const isDay = (value: string | undefined): value is string => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** A gym page's title, description and share card; a gym that isn't live isn't indexed. */
export function gymMetadata(gym: GymDetail | null): Metadata {
  if (!gym) return { title: "Gym · Ruxstar", robots: { index: false } };
  const title = `${gym.name} · Ruxstar`;
  const kind = gym.womenOnly ? "Gym for women" : "Gym";
  const description = `${kind} in ${gym.city}. ${priceFromText(gym)}. ${gym.facilities
    .slice(0, 4)
    .map((f) => f.name)
    .join(", ")}${gym.facilities.length ? ". " : ""}Join with ${gym.business.name}.`;
  const photo = gym.photos[0] ?? gym.photo;
  const images = photo ? [{ url: photo.url, width: photo.width, height: photo.height, alt: gym.name }] : undefined;
  const url = gymHref(gym.id);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "Ruxstar", url, title, description, images },
    twitter: { card: photo ? "summary_large_image" : "summary", title, description },
  };
}
