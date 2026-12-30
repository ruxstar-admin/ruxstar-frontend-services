import type { Metadata } from "next";
import type { TagTone } from "@/components/ui";
import type {
  AddOnView,
  Amenity,
  Food,
  HallDeposit,
  HallStatus,
  LiveOrPaused,
  PackageKind,
  PackageView,
  PaymentKind,
  RoyaltyBasis,
  ServiceView,
  SessionName,
  VenueCharges,
  VenueDetail,
  VenueStatus,
  VisitStatus,
} from "@/lib/api/halls";
import { money } from "@/lib/api/shops";
import { dayText, fromIst } from "@/lib/events";
import { clockText, weekdayOf } from "@/lib/turf";

export { addDays, clockText, dayLong, dayShort, directionsUrl, rangeText, weekdayOf } from "@/lib/turf";
export { dayText, fromIst, istParts, istToday, paiseOf, timeText } from "@/lib/events";

export const AMENITY_LABEL: Record<Amenity, string> = {
  parking: "Parking",
  valet: "Valet parking",
  air_conditioning: "Air conditioned",
  power_backup: "Power backup",
  wheelchair: "Wheelchair access",
  lift: "Lift",
  stage: "Stage",
  sound_system: "Sound system",
  dining_hall: "Dining hall",
  kitchen: "Kitchen",
  bridal_room: "Bridal room",
  guest_rooms: "Guest rooms",
  lawn: "Lawn",
  wifi: "Wi-Fi",
};
export const AMENITIES = Object.keys(AMENITY_LABEL) as Amenity[];

export const SESSION_LABEL: Record<SessionName, string> = { morning: "Morning", evening: "Evening", full_day: "Full day" };
export const SESSIONS = Object.keys(SESSION_LABEL) as SessionName[];
export const KIND_LABEL: Record<PackageKind, string> = { hall_only: "Hall Only", catering: "Catering" };

/** Whether to offer the hall with no package: not when the venue has its own hall-only package, which is the same thing. */
export const offersBareHall = (packages: readonly Pick<PackageView, "kind" | "status">[]) => !packages.some((p) => p.kind === "hall_only" && p.status === "live");

/** Asked about every package. */
export const MAIN_SERVICES = ["Sound", "DJ", "Stage Decoration"];
export const MORE_SERVICES = ["Catering", "Photography", "Videography", "Lighting", "LED Screens", "Floral Decoration", "Generators"];
export const BASIS_LABEL: Record<RoyaltyBasis, string> = { event: "per event", session: "per session" };
/** "Bring your own: ₹1,000 royalty per event". */
export const outsideText = (s: Pick<ServiceView, "outside" | "royalty" | "basis">) =>
  s.outside === "not_allowed"
    ? "Bringing your own isn’t allowed"
    : s.outside === "free"
      ? "Bring your own: free"
      : `Bring your own: ${money(s.royalty ?? 0)} royalty ${BASIS_LABEL[s.basis ?? "event"]}`;
export const venueServiceText = (s: Pick<ServiceView, "price">) => (s.price === null ? "The venue doesn’t offer it" : `The venue’s own: ${money(s.price)}`);
export const ROYALTY_NOTE = "A royalty is what the venue charges for letting in someone from outside. Your provider bills you separately.";
export const bookedServiceText = (s: { name: string; by: "venue" | "outside"; price: number; basis: RoyaltyBasis | null }) =>
  s.by === "venue" ? `${s.name}, by the venue` : s.price > 0 ? `${s.name}, your own: royalty ${BASIS_LABEL[s.basis ?? "event"]}` : `${s.name}, your own: free`;
/** What a picked service adds to the bill. */
export const servicePrice = (s: Pick<ServiceView, "price" | "outside" | "royalty">, by: "venue" | "outside") => (by === "venue" ? (s.price ?? 0) : s.outside === "royalty" ? (s.royalty ?? 0) : 0);
export const FOOD_LABEL: Record<Food, string> = { veg: "Veg", non_veg: "Non-veg", both: "Veg and non-veg" };
export const FOODS = Object.keys(FOOD_LABEL) as Food[];
export const PAYMENT_LABEL: Record<PaymentKind, string> = { advance: "Advance", balance: "Balance", full: "In full" };

export const BOOKING_STATUS: Record<HallStatus, { label: string; tone: TagTone }> = {
  awaiting_payment: { label: "Not paid yet", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};
export const VENUE_STATUS: Record<VenueStatus, { label: string; tone: TagTone }> = {
  draft: { label: "Draft", tone: "warning" },
  live: { label: "Live", tone: "success" },
  removed: { label: "Taken down", tone: "danger" },
};
export const LIVE_STATUS: Record<LiveOrPaused, { label: string; tone: TagTone }> = {
  live: { label: "Taking bookings", tone: "success" },
  paused: { label: "Paused", tone: "neutral" },
};
export const VISIT_STATUS: Record<VisitStatus, { label: string; tone: TagTone }> = {
  requested: { label: "Waiting for the venue", tone: "warning" },
  accepted: { label: "Accepted", tone: "success" },
  declined: { label: "Declined", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/** The team permissions that open the desk. */
export const HALLS_PERMISSIONS = ["halls.bookings", "halls.block", "halls.cancel", "halls.visits"] as const;
export type HallsPermission = (typeof HALLS_PERMISSIONS)[number];

/** The same limits as the API's. */
export const MAX_PHOTOS = 8;
export const MAX_PRICE = 5_00_000_00;
export const MAX_PLATE_PRICE = 10_000_00;
export const MAX_ADD_ON_PRICE = 2_00_000_00;
/** One online payment's most. */
export const MAX_ORDER_TOTAL = 5_00_000_00;

// Months, for the calendars.

const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

export const monthOf = (day: string) => day.slice(0, 7);
/** "December 2026". */
export const monthText = (month: string) => `${MONTHS_LONG[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
export function addMonths(month: string, n: number): string {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}
export const isMonth = (value: string | undefined): value is string => !!value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
export const isDay = (value: string | undefined): value is string => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** A month's days as weeks, Monday first, with nulls before the 1st and after the last. */
export function monthWeeks<D extends { date: string }>(days: readonly D[]): (D | null)[][] {
  if (!days.length) return [];
  const lead = (weekdayOf(days[0]!.date) + 6) % 7;
  const cells: (D | null)[] = [...Array<null>(lead).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
export const WEEK_HEAD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

// Prices.

export const plural = (n: number, word: string) => `${n.toLocaleString("en-IN")} ${word}${n === 1 ? "" : "s"}`;

/** "From ₹40,000 a session", or why it can't be booked. */
export const priceFromText = (priceFrom: number | null) => (priceFrom === null ? "Not taking bookings" : `From ${money(priceFrom)} a session`);

/** "₹650 a plate · at least 100". */
export function plateText(p: Pick<PackageView, "platePrice" | "minPlates">): string {
  if (p.platePrice === null) return "";
  return `${money(p.platePrice)} a plate${p.minPlates ? ` · at least ${p.minPlates}` : ""}`;
}

/** "Seats 300 · up to 500 guests". */
export const capacityText = (h: { seated: number; floating: number }) => `Seats ${h.seated.toLocaleString("en-IN")} · up to ${plural(h.floating, "guest")}`;

export type ChargeKind = "electricity" | "cleaning";
export const CHARGE_LABEL: Record<ChargeKind, string> = { electricity: "Electricity", cleaning: "Cleaning" };

export const chargesOf = (c?: VenueCharges): { kind: ChargeKind; price: number }[] =>
  (["electricity", "cleaning"] as const).flatMap((kind) => (c?.[kind] ? [{ kind, price: c[kind] }] : []));

/** When a deposit goes back, the same words as the app. */
export const DEPOSIT_RULE = "It comes back 48 hours after the event, unless Ruxstar agrees there was damage.";

/** Where a booking's deposit stands, for the customer or the venue. */
export function depositText(d: HallDeposit, viewer: "customer" | "venue"): string {
  if (d.state === "due") return `${money(d.amount)} to pay. ${DEPOSIT_RULE}`;
  if (d.state === "held") return d.returnAt ? `Ruxstar holds ${money(d.amount)}. It goes back on ${dayText(d.returnAt)}, unless Ruxstar agrees there was damage.` : `Ruxstar holds ${money(d.amount)}. ${DEPOSIT_RULE}`;
  if (d.state === "claimed") {
    const asked = d.claim ? `${money(d.claim.amount)} for damage: “${d.claim.reason}”` : "part of it for damage";
    return `${viewer === "customer" ? "The venue" : "You"} asked to keep ${asked}. Ruxstar is checking and will decide.`;
  }
  const note = d.note ? ` Ruxstar’s note: “${d.note}”` : "";
  if (d.kept <= 0) return `${money(d.amount)} went back${viewer === "customer" ? " to how you paid" : " to the customer"}.${note}`;
  const back = d.amount - d.kept;
  return `${viewer === "customer" ? "The venue" : "You"} kept ${money(d.kept)} for damage${back > 0 ? ` and ${money(back)} went back${viewer === "customer" ? " to how you paid" : " to the customer"}` : ""}.${note}`;
}

export interface Breakdown {
  hall: number;
  plates: number;
  catering: number;
  addOns: number;
  /** What the venue adds to every booking: electricity, cleaning. */
  charges: { kind: ChargeKind; price: number }[];
  /** Refundable, apart from the total; paid with the last payment. */
  deposit: number;
  items: number;
  discount: number;
  platformFee: number;
  total: number;
  /** Paid now: the platform fee with the venue's share, or everything. */
  advance: number;
  balance: number;
  /** When the balance is due; null when it's all paid now. */
  balanceDueAt: string | null;
}

/** The same split the API makes when booking, for showing before checkout. */
export function breakdownOf(input: {
  date: string;
  start: string;
  hallPrice: number;
  pkg: Pick<PackageView, "kind" | "platePrice" | "minPlates"> | null;
  guests: number | null;
  addOns: readonly Pick<AddOnView, "price">[];
  services?: readonly { price: number }[];
  charges?: VenueCharges;
  deposit?: number | null;
  discount: number;
  platformFee: number;
  terms: { advancePercent: number; balanceDueDays: number };
  now?: number;
}): Breakdown {
  const plates = input.pkg?.kind === "catering" && input.guests ? Math.max(input.guests, input.pkg.minPlates ?? 0) : 0;
  const catering = plates * (input.pkg?.platePrice ?? 0);
  const addOns = input.addOns.reduce((s, a) => s + a.price, 0);
  const services = (input.services ?? []).reduce((s, x) => s + x.price, 0);
  const charges = chargesOf(input.charges);
  const deposit = input.deposit ?? 0;
  const items = input.hallPrice + catering + addOns + services + charges.reduce((s, c) => s + c.price, 0);
  const supply = items - input.discount;
  const total = supply + input.platformFee;
  const dueAt = Date.parse(fromIst(input.date, input.start)) - input.terms.balanceDueDays * 86_400_000;
  const later = input.terms.advancePercent < 100 && (input.now ?? Date.now()) < dueAt ? supply - Math.round((supply * input.terms.advancePercent) / 100) : 0;
  const base = { hall: input.hallPrice, plates, catering, addOns, charges, deposit, items, discount: input.discount, platformFee: input.platformFee, total };
  if (later <= 0) return { ...base, advance: total, balance: 0, balanceDueAt: null };
  return { ...base, advance: total - later, balance: later, balanceDueAt: new Date(dueAt).toISOString() };
}

/** "25% now, the rest 7 days before" in a line. */
export const termsLine = (t: { advancePercent: number; balanceDueDays: number }) =>
  t.advancePercent >= 100
    ? "Paid in full when you book."
    : `${t.advancePercent}% now, the rest online ${plural(t.balanceDueDays, "day")} before the event. Sooner than that, it's paid in full.`;

/** Every quarter hour of the day for session pickers; `24:00` ends at midnight. */
export const QUARTER_HOURS = Array.from({ length: 97 }, (_, i) => {
  const value = `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`;
  return { value, label: i === 96 ? "Midnight" : clockText(value) };
});

/** The days a visit can be asked for: from tomorrow up to 90 days ahead. */
// Where things are on the site.

export const venueHref = (id: string) => `/halls/${id}`;
export const bookHref = (venueId: string, pick: { hall?: string; date?: string; session?: SessionName } = {}) => {
  const q = new URLSearchParams();
  if (pick.hall) q.set("hall", pick.hall);
  if (pick.date) q.set("date", pick.date);
  if (pick.session) q.set("session", pick.session);
  const qs = q.toString();
  return `/halls/${venueId}/book${qs ? `?${qs}` : ""}`;
};
export const visitHref = (venueId: string) => `/halls/${venueId}/visit`;
export const bookingHref = (id: string) => `/hall-bookings/${id}`;
export const deskHref = (venueId: string) => `/desk/halls/${venueId}`;
export const deskBookingHref = (id: string) => `/desk/halls/bookings/${id}`;
export const vendorVenueHref = (id: string) => `/vendor/venues/${id}`;

const isId = (id: string | undefined): id is string => !!id && /^[a-f0-9]{24}$/.test(id);

/** A booking link's picks, keeping only well-formed ones. */
export const bookQuery = (query: { hall?: string; date?: string; session?: string }) => ({
  hall: isId(query.hall) ? query.hall : undefined,
  date: isDay(query.date) ? query.date : undefined,
  session: SESSIONS.find((s) => s === query.session),
});

/** A venue page's title, description and share card; a venue that isn't live isn't indexed. */
export function venueMetadata(venue: VenueDetail | null): Metadata {
  if (!venue) return { title: "Function hall · Ruxstar", robots: { index: false } };
  const title = `${venue.name} · Ruxstar`;
  const description = `Function hall in ${venue.city} for up to ${plural(venue.capacity, "guest")}. ${priceFromText(venue.priceFrom)}. Book with ${venue.business.name}.`;
  const photo = venue.photos[0] ?? venue.photo;
  const images = photo ? [{ url: photo.url, width: photo.width, height: photo.height, alt: venue.name }] : undefined;
  const url = venueHref(venue.id);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "Ruxstar", url, title, description, images },
    twitter: { card: photo ? "summary_large_image" : "summary", title, description },
  };
}
