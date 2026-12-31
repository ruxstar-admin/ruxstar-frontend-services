import type { CouponPatch, ManagedCoupon, NewCoupon } from "@/lib/api/admin";
import { keepTyped, numberError } from "@/lib/numbers";

type CouponState = ManagedCoupon["state"];
type CouponKind = ManagedCoupon["kind"];

/** Same words as the app. */
export const STATE: Record<CouponState, { label: string; tone: "neutral" | "success" | "warning" }> = {
  active: { label: "Active", tone: "success" },
  scheduled: { label: "Starts later", tone: "neutral" },
  ended: { label: "Ended", tone: "neutral" },
  used_up: { label: "Used up", tone: "warning" },
  off: { label: "Off", tone: "neutral" },
};

/** A flat coupon takes at most ₹10,000 off, and a percent coupon's most-off is the same. */
export const MAX_OFF_RUPEES = 10_000;
export const MAX_USES = 1_000_000;
export const MAX_PER_CUSTOMER = 100;
const MAX_MIN_ORDER_RUPEES = 5_00_000;

/** Kinds of business whose orders take coupons, and what a coupon comes off there. */
export const COUPON_MODULES = ["pod", "events", "coaching", "turf", "stays", "shop", "grocery", "gigs", "salon", "clinic", "halls", "gym"] as const;
export type CouponModule = (typeof COUPON_MODULES)[number];
export const COUPON_WHERE: Record<CouponModule, string> = {
  pod: "print orders",
  events: "event tickets",
  coaching: "coaching fees",
  turf: "turf bookings",
  stays: "PG and hostel reservations",
  shop: "local shop orders",
  grocery: "grocery orders",
  gigs: "freelance orders",
  salon: "salon appointments",
  clinic: "clinic appointments",
  halls: "function hall bookings",
  gym: "gym memberships",
};
const KIND_WORD: Record<CouponModule, string> = {
  pod: "Print",
  events: "Events",
  coaching: "Coaching",
  turf: "Sports",
  stays: "Stays",
  shop: "Shops",
  grocery: "Grocery",
  gigs: "Freelance",
  salon: "Salon",
  clinic: "Clinic",
  halls: "Halls",
  gym: "Gyms",
};

const takesCoupons = (module: string): module is CouponModule => (COUPON_MODULES as readonly string[]).includes(module);

/** A vendor's businesses a coupon can work at, named with their kind when they have more than one kind. */
export function couponBusinesses(businesses: { id: string; name: string; module: string }[]): { id: string; name: string }[] {
  const usable = businesses.filter((b) => takesCoupons(b.module));
  const mixed = new Set(usable.map((b) => b.module)).size > 1;
  return usable.map((b) => ({ id: b.id, name: mixed ? `${b.name} · ${KIND_WORD[b.module as CouponModule]}` : b.name }));
}

/** "Every print shop", or where a Ruxstar coupon works: "Every business, on print orders and event tickets". */
export function everywhereLine(modules: readonly string[]): string {
  const where = COUPON_MODULES.filter((m) => modules.includes(m));
  if (where.length <= 1 && (where[0] ?? "pod") === "pod") return "Every print shop";
  const words = where.map((m) => COUPON_WHERE[m]);
  return `Every business, on ${words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : words[0]}`;
}

/** Who pays for a coupon, in the customer's words: "Ruxstar offer", or the business's own. */
export const offerWord = (fundedBy: "ruxstar" | "vendor", module: CouponModule = "pod") =>
  fundedBy === "ruxstar"
    ? "Ruxstar offer"
    : module === "events"
      ? "Organiser offer"
      : module === "coaching"
        ? "Institute offer"
        : module === "turf"
          ? "Ground offer"
          : module === "stays"
            ? "Property offer"
            : module === "gigs"
              ? "Freelancer offer"
              : module === "salon"
                ? "Salon offer"
                : module === "clinic"
                  ? "Clinic offer"
                  : module === "halls"
                    ? "Venue offer"
                    : module === "gym"
                      ? "Gym offer"
                      : module === "grocery"
                        ? "Store offer"
                        : "Shop offer";

export const cleanCode = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
/** Keeps `.` and `-` so 1.5 and -100 stay on screen and fail validation instead of becoming 15 and 100. */
export const cleanAmount = (text: string) => keepTyped(text);
export const cleanCount = (text: string) => keepTyped(text);

const paiseOf = (rupees: string) => Math.round(Number(rupees) * 100);
const rupeesOf = (paise: number) => String(paise / 100);

/** A day in India as `YYYY-MM-DD`. */
export const dayKeyOf = (iso: string) => new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 10);
export const todayKey = () => dayKeyOf(new Date().toISOString());
/** A coupon starts at the beginning of its first day and ends at the end of its last, in India. */
export const startOf = (key: string) => `${key}T00:00:00+05:30`;
export const endOf = (key: string) => `${key}T23:59:59+05:30`;
export const dayText = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export const usesLine = (c: Pick<ManagedCoupon, "used" | "limit">) => (c.limit !== null ? `${c.used} of ${c.limit} used` : `${c.used} used`);
export const perCustomerLine = (c: Pick<ManagedCoupon, "perCustomer">) =>
  c.perCustomer === null ? "No limit" : c.perCustomer === 1 ? "Once" : `${c.perCustomer} times`;

/** What the form holds, as typed. Empty dates mean "today" and "no end"; empty limits mean none. */
export interface CouponDraft {
  code: string;
  kind: CouponKind;
  value: string;
  cap: string;
  minOrder: string;
  starts: string;
  ends: string;
  limit: string;
  perCustomer: string;
  firstOrderOnly: boolean;
  listed: boolean;
  businessIds: string[];
  /** Ruxstar's coupons only: rupees, and city names with commas between. */
  budget: string;
  cities: string;
}

export const MAX_BUDGET_RUPEES = 100_00_00_000;
export const cityList = (text: string) => [...new Set(text.split(",").map((c) => c.trim().toLowerCase()).filter(Boolean))];
export const cityNames = (cities: string[]) => cities.map((c) => c.replace(/\b\w/g, (l) => l.toUpperCase())).join(", ");
const staffTerms = (d: CouponDraft) => ({ budget: d.budget ? paiseOf(d.budget) : null, cities: cityList(d.cities) });
/** What only a coupon Ruxstar pays for has, for a new one. */
export const staffTermsOf = (d: CouponDraft) => staffTerms(d);

export const emptyDraft = (): CouponDraft => ({
  code: "",
  kind: "percent",
  value: "",
  cap: "",
  minOrder: "",
  starts: "",
  ends: "",
  limit: "",
  perCustomer: "1",
  firstOrderOnly: false,
  listed: true,
  businessIds: [],
  budget: "",
  cities: "",
});

export const draftOf = (c: ManagedCoupon): CouponDraft => ({
  code: c.code,
  kind: c.kind,
  value: c.kind === "percent" ? String(c.value) : rupeesOf(c.value),
  cap: c.cap !== null ? rupeesOf(c.cap) : "",
  minOrder: c.minOrder ? rupeesOf(c.minOrder) : "",
  starts: c.startsAt ? dayKeyOf(c.startsAt) : "",
  ends: c.endsAt ? dayKeyOf(c.endsAt) : "",
  limit: c.limit !== null ? String(c.limit) : "",
  perCustomer: c.perCustomer !== null ? String(c.perCustomer) : "",
  firstOrderOnly: c.firstOrderOnly,
  listed: c.listed,
  businessIds: c.businesses.map((b) => b.id),
  budget: c.budget ? rupeesOf(c.budget) : "",
  cities: cityNames(c.cities),
});

export type DraftErrors = Partial<Record<"code" | "value" | "cap" | "minOrder" | "starts" | "ends" | "limit" | "perCustomer" | "shops" | "budget" | "cities", string>>;

/** What's wrong with the draft, field by field. `creating` checks the code and discount, which can't change later. */
export function draftErrors(d: CouponDraft, { creating, needsShops, today }: { creating: boolean; needsShops: boolean; today: string }): DraftErrors {
  const errors: DraftErrors = {};
  const most = `From ₹1 to ₹${MAX_OFF_RUPEES.toLocaleString("en-IN")}`;
  if (creating) {
    if (!/^[A-Z0-9]{4,16}$/.test(d.code)) errors.code = "4 to 16 letters and digits";
    if (numberError(d.value, d.kind === "percent" ? "whole" : "rupees", d.kind === "percent" ? { min: 1, max: 100 } : { min: 1, max: MAX_OFF_RUPEES })) {
      errors.value = d.kind === "percent" ? "A whole number from 1 to 100" : d.value.includes("-") ? "Enter a price of ₹0 or more" : most;
    }
    if (d.kind === "percent" && d.cap.trim() && numberError(d.cap, "rupees", { min: 1, max: MAX_OFF_RUPEES })) {
      errors.cap = d.cap.includes("-") ? "Enter a price of ₹0 or more" : `${most}, or empty for no most`;
    }
    if (d.starts && d.starts < today) errors.starts = "Pick today or a later day";
  }
  if (d.minOrder.trim() && numberError(d.minOrder, "rupees", { min: 0, max: MAX_MIN_ORDER_RUPEES })) {
    errors.minOrder = d.minOrder.includes("-") ? "Enter ₹0 or more, or leave it empty" : "Up to ₹5,00,000, or empty for none";
  }
  if (d.ends && (d.ends < today || (d.starts && d.ends < d.starts))) errors.ends = "Pick a day on or after the start";
  if (d.limit.trim() && numberError(d.limit, "whole", { min: 1, max: MAX_USES })) errors.limit = d.limit.includes(".") || d.limit.includes("-") ? "Enter a whole number, or leave it empty" : "At least 1, or empty for no limit";
  if (d.perCustomer.trim() && numberError(d.perCustomer, "whole", { min: 1, max: MAX_PER_CUSTOMER })) {
    errors.perCustomer = d.perCustomer.includes(".") || d.perCustomer.includes("-") ? "Enter a whole number, or leave it empty" : `1 to ${MAX_PER_CUSTOMER}, or empty for no limit`;
  }
  if (d.budget.trim() && numberError(d.budget, "rupees", { min: 1, max: MAX_BUDGET_RUPEES })) errors.budget = "₹1 or more, or empty for no limit";
  if (cityList(d.cities).some((c) => c.length < 2 || c.length > 60)) errors.cities = "City names with commas between, like Hyderabad, Pune";
  if (needsShops && !d.businessIds.length) errors.shops = "Pick at least one business";
  return errors;
}

const terms = (d: CouponDraft) => ({
  minOrder: d.minOrder ? paiseOf(d.minOrder) : 0,
  startsAt: d.starts ? startOf(d.starts) : null,
  endsAt: d.ends ? endOf(d.ends) : null,
  limit: d.limit ? Number(d.limit) : null,
  perCustomer: d.perCustomer ? Number(d.perCustomer) : null,
  firstOrderOnly: d.firstOrderOnly,
  listed: d.listed,
});

/** The body without shops; a vendor's adds `businessIds`. */
export function newCouponOf(d: CouponDraft): NewCoupon {
  return {
    code: d.code,
    kind: d.kind,
    value: d.kind === "percent" ? Number(d.value) : paiseOf(d.value),
    ...(d.kind === "percent" ? { cap: d.cap ? paiseOf(d.cap) : null } : {}),
    ...terms(d),
  };
}

/** Only what changed since `before`. A start that has already passed isn't sent again. */
export function patchOf(d: CouponDraft, before: ManagedCoupon): CouponPatch {
  const next = terms(d);
  const was = terms(draftOf(before));
  const patch: CouponPatch = {};
  for (const key of Object.keys(next) as (keyof typeof next)[]) {
    if (next[key] !== was[key]) Object.assign(patch, { [key]: next[key] });
  }
  if (before.fundedBy === "ruxstar") {
    const staff = staffTerms(d);
    if (staff.budget !== before.budget) patch.budget = staff.budget;
    if (staff.cities.join() !== before.cities.join()) patch.cities = staff.cities;
  }
  if (before.state !== "scheduled") delete patch.startsAt;
  return patch;
}

export const shopsChanged = (d: CouponDraft, before: ManagedCoupon) =>
  [...d.businessIds].sort().join() !== before.businesses.map((b) => b.id).sort().join();
