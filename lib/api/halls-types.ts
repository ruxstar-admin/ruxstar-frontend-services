/**
 * Function halls & banquets' API shapes, written from the backend's `src/modules/halls/contracts.ts` and checked against
 * the generated schema at the end of this file. A venue has halls booked by the date and session, packages (the hall alone
 * or catering by the plate) and add-ons. Amounts are paise; times are ISO strings; days are India's `YYYY-MM-DD`, months
 * `YYYY-MM` and clocks India's `HH:MM`.
 */

import type { InvoiceRef } from "./invoices";
import type { paths } from "./schema";

export type VenueStatus = "draft" | "live" | "removed";
/** paused: shown but not bookable. */
export type LiveOrPaused = "live" | "paused";
/** morning takes the first half of the day, evening the second, full_day both. */
export type SessionName = "morning" | "evening" | "full_day";
/** catering is priced by the plate. */
export type PackageKind = "hall_only" | "catering";
export type Food = "veg" | "non_veg" | "both";
export type HallStatus = "awaiting_payment" | "confirmed" | "cancelled";
export type PaymentKind = "advance" | "balance" | "full";
export type VisitStatus = "requested" | "accepted" | "declined" | "cancelled";
export type HalfState = "free" | "held" | "booked" | "blocked";
export type Amenity =
  | "parking"
  | "valet"
  | "air_conditioning"
  | "power_backup"
  | "wheelchair"
  | "lift"
  | "stage"
  | "sound_system"
  | "dining_hall"
  | "kitchen"
  | "bridal_room"
  | "guest_rooms"
  | "lawn"
  | "wifi";

export interface HallPhoto {
  id: string;
  url: string;
  width: number;
  height: number;
}
export interface Point {
  lat: number;
  lng: number;
}
interface BusinessRef {
  id: string;
  name: string;
}

export interface HallsRules {
  /** New venues' default share paid up front; the platform fee is on top. */
  advancePercent: number;
  minAdvancePercent: number;
  maxAdvancePercent: number;
  /** New venues' default: the balance is due this many days before the event. */
  balanceDueDays: number;
  minBalanceDueDays: number;
  maxBalanceDueDays: number;
  refundFullDays: number;
  refundHalfDays: number;
  halfPercent: number;
  minFullDays: number;
  maxFullDays: number;
  holdMinutes: number;
  bookAheadDays: number;
  maxVenues: number;
  maxHalls: number;
  maxPackages: number;
  maxAddOns: number;
}
export interface HallsRulesView extends HallsRules {
  commissionBps: number;
  platformFee: number;
}

// Venues, as customers see them.

export interface SessionView {
  session: SessionName;
  /** Morning, Evening or Full day. */
  name: string;
  start: string;
  end: string;
  price: number;
  /** On Saturdays and Sundays, when it differs. */
  weekendPrice: number | null;
}
export interface HallView {
  id: string;
  name: string;
  description: string | null;
  photos: HallPhoto[];
  /** Guests seated. */
  seated: number;
  /** Guests standing and moving about; the most a booking can bring. */
  floating: number;
  /** In the order morning, evening, full day. */
  sessions: SessionView[];
  status: LiveOrPaused;
}
export type OutsideRule = "not_allowed" | "free" | "royalty";
export type RoyaltyBasis = "event" | "session";
/** One service of a package: what the venue offers, and whether customers may bring someone else for it. */
export interface ServiceView {
  id: string;
  name: string;
  description: string | null;
  /** The venue's own price; null when it doesn't offer it. */
  price: number | null;
  outside: OutsideRule;
  royalty: number | null;
  basis: RoyaltyBasis | null;
  status: LiveOrPaused;
}
export interface PackageView {
  services: ServiceView[];
  id: string;
  kind: PackageKind;
  name: string;
  /** Catering only. */
  food: Food | null;
  /** Catering only: per plate. */
  platePrice: number | null;
  /** Catering only: the fewest plates charged, whatever the guest count. */
  minPlates: number | null;
  menu: string | null;
  status: LiveOrPaused;
}
export interface AddOnView {
  id: string;
  name: string;
  description: string | null;
  price: number;
  status: LiveOrPaused;
}

export interface VenueCard {
  id: string;
  name: string;
  business: BusinessRef;
  city: string;
  address: string;
  /** The first photo. */
  photo: HallPhoto | null;
  amenities: Amenity[];
  /** The largest floating capacity of a bookable hall. */
  capacity: number;
  /** The lowest session price of a bookable hall. */
  priceFrom: number | null;
  /** Bookable halls. */
  halls: number;
}
export interface VenueFilters {
  city?: string;
  q?: string;
  /** Venues with a hall that takes this many. */
  guests?: number;
  /** Paise. Venues whose cheapest session costs at most this. */
  maxPrice?: number;
  /** A bookable hall has a session free that day. */
  date?: string;
  parking?: boolean;
  ac?: boolean;
  catering?: boolean;
}

/** Added to every booking; null: included in the hall's price. Paise. */
export interface VenueCharges {
  electricity: number | null;
  cleaning: number | null;
}

/** The refundable deposit on a booking: due with the last payment, back 48 hours after the event unless Ruxstar agrees there was damage. */
export interface HallDeposit {
  amount: number;
  state: "due" | "held" | "claimed" | "returned";
  paidAt: string | null;
  returnAt: string | null;
  claim: { amount: number; reason: string; at: string } | null;
  /** What the venue was given of it for damage. */
  kept: number;
  note: string | null;
}

export interface VenueDetail extends VenueCard {
  description: string | null;
  venue: { address: string; city: string; pincode: string | null; point: Point | null };
  photos: HallPhoto[];
  /** Bookable and paused halls, in the venue's order. */
  hallList: HallView[];
  packages: PackageView[];
  addOns: AddOnView[];
  charges: VenueCharges;
  deposit: number | null;
  terms: { advancePercent: number; balanceDueDays: number; text: string };
  refunds: { fullDays: number; halfDays: number; halfPercent: number };
  /** The refund rule in one sentence. */
  refundRule: string;
  platformFee: number;
  status: VenueStatus;
  canBook: boolean;
  whyNot: string | null;
  rating?: { average: number | null; count: number };
}

// A hall's calendar.

export interface CalendarSession {
  session: SessionName;
  start: string;
  end: string;
  price: number;
  /** The weekend price applies. */
  weekend: boolean;
  /** Nobody holds, booked or blocked any half of the day it takes. */
  free: boolean;
}
export interface CalendarDay {
  date: string;
  /** Not past, within how far ahead bookings go, and the hall is taking bookings. */
  bookable: boolean;
  sessions: CalendarSession[];
}
export interface HallCalendar {
  hall: { id: string; name: string; floating: number; status: LiveOrPaused };
  month: string;
  days: CalendarDay[];
}
export interface CalendarQuery {
  month?: string;
}

// Booking.

export interface HallPick {
  date: string;
  session: SessionName;
  /** Leave out or null for the hall alone. */
  packageId?: string | null;
  /** Needed with a catering package; at most the hall's floating capacity. */
  guests?: number | null;
  addOnIds?: string[];
  /** Each service once: the venue's own, or someone the customer brings. */
  services?: ServicePick[];
}
export interface ServicePick {
  id: string;
  by: "venue" | "outside";
}
export interface BookInput extends HallPick {
  note?: string | null;
  coupon?: string;
  returnTo: string;
}
export interface OffersInput extends HallPick {
  code?: string;
}
export interface CouponOffer {
  code: string;
  fundedBy: "ruxstar" | "vendor";
  label: string;
  terms: string | null;
  discount: number;
  problem: string | null;
}
export interface Offers {
  offers: CouponOffer[];
  checked: { code: string; discount: number; problem: string | null } | null;
}

interface Money {
  percent: number;
  amount: number;
}
export interface AppliedCoupon {
  code: string;
  fundedBy: "ruxstar" | "vendor";
  label: string;
}

interface BookingFields {
  id: string;
  orderNo: number;
  status: HallStatus;
  venue: { id: string; name: string; address: string; city: string; point: Point | null; photo: HallPhoto | null; removed: boolean };
  hall: { id: string; name: string };
  business: BusinessRef;
  date: string;
  session: SessionName;
  start: string;
  end: string;
  startAt: string;
  endAt: string;
  guests: number | null;
  /** As booked; null for the hall alone. */
  package: { id: string; kind: PackageKind; name: string; food: Food | null; platePrice: number | null; plates: number; menu: string | null } | null;
  addOns: { id: string; name: string; price: number }[];
  /** `outside`: `price` is the royalty to the venue, 0 when free. */
  services: { id: string; name: string; by: "venue" | "outside"; price: number; basis: RoyaltyBasis | null }[];
  charges: { kind: "electricity" | "cleaning"; price: number }[];
  /** Apart from the price and `payment.paid`; in `payment.due` while it's to be paid. */
  deposit: HallDeposit | null;
  note: string | null;
  price: { hall: number; catering: number; addOns: number; services: number; charges: number; items: number; discount: number; platformFee: number; total: number };
  coupon: AppliedCoupon | null;
  payment: {
    advance: number;
    balance: number;
    paid: number;
    due: number;
    /** Null when it's all paid up front. */
    balanceDueAt: string | null;
    /** The balance wasn't paid by then: the venue may cancel. */
    overdue: boolean;
  };
  /** Every checkout started; paid ones have `paidAt`. */
  payments: { kind: PaymentKind; amount: number; paidAt: string | null }[];
  refundRule: string;
  /** Cancelled: what came back, as a share of what was paid. */
  refund: Money | null;
  cancelledBy: "customer" | "venue" | "ruxstar" | null;
  /** The venue cancelled it because the balance wasn't paid. */
  unpaidBalance: boolean;
  refunds: { amount: number; status: "pending" | "done"; reason: string; at: string }[];
  reason: string | null;
  /** Unpaid, the hall goes back after this. */
  payBy: string | null;
  paymentPending: boolean;
  createdAt: string;
}
export interface HallBooking extends BookingFields {
  /** It hasn't started, or it is unpaid. */
  canCancel: boolean;
  /** Paid in advance, the balance not yet paid, and the event still to come. */
  canPayBalance: boolean;
  /** What cancelling it now gives back. */
  refundIfCancelled: Money | null;
  invoices?: InvoiceRef[];
  canReview?: boolean;
  reviewUntil?: string | null;
}
export interface Placed {
  booking: HallBooking;
  checkoutUrl: string;
}
export type MyBookingsView = "current" | "past";

// Site visits.

export interface Visit {
  id: string;
  venue: { id: string; name: string };
  customer: { name: string; phone: string };
  message: string | null;
  /** What the customer asked for. */
  asked: { date: string; from: string; to: string };
  date: string;
  /** Accepted, the time agreed. */
  from: string;
  to: string;
  status: VisitStatus;
  /** The venue's note when it accepted or declined. */
  note: string | null;
  canCancel: boolean;
  decidedAt: string | null;
  createdAt: string;
}
export interface VisitInput {
  date: string;
  from: string;
  to: string;
  /** Your account's number when left out. */
  phone?: string;
  message?: string | null;
}
export interface AcceptVisitInput {
  date?: string;
  from?: string;
  to?: string;
  note?: string;
}
export type VisitsView = "open" | "all";

// The owner's setup.

export interface VenueInput {
  name: string;
  description?: string | null;
  venue: { address: string; city: string; pincode?: string | null; point?: Point | null };
  amenities?: Amenity[];
  advancePercent?: number;
  balanceDueDays?: number;
  refunds?: { fullDays: number; halfDays: number };
  charges?: VenueCharges;
  deposit?: number | null;
}
export type VenuePatch = Partial<VenueInput>;
export interface SessionInput {
  session: SessionName;
  start: string;
  end: string;
  price: number;
  weekendPrice?: number | null;
}
export interface HallInput {
  name: string;
  description?: string | null;
  seated: number;
  /** At least `seated`. */
  floating: number;
  /** Each session once. */
  sessions: SessionInput[];
  status?: LiveOrPaused;
}
export type HallPatch = Partial<HallInput>;
export interface PackageInput {
  kind: PackageKind;
  name: string;
  food?: Food | null;
  platePrice?: number | null;
  minPlates?: number | null;
  menu?: string | null;
  status?: LiveOrPaused;
  services?: ServiceInput[];
}
export interface ServiceInput {
  id?: string;
  name: string;
  description?: string | null;
  price?: number | null;
  outside: OutsideRule;
  royalty?: number | null;
  basis?: RoyaltyBasis | null;
  status?: LiveOrPaused;
}
export type PackagePatch = Partial<PackageInput>;
export interface AddOnInput {
  name: string;
  description?: string | null;
  price: number;
  status?: LiveOrPaused;
}
export type AddOnPatch = Partial<AddOnInput>;

export interface VendorVenue extends VenueDetail {
  publishedAt: string | null;
  removal: { reason: string; at: string } | null;
  /** What it needs before it can be published. */
  missing: string[];
  /** Paid bookings still to come. */
  upcoming: number;
}

// The desk: the owner and their team.

export interface DeskVenue {
  id: string;
  name: string;
  business: BusinessRef;
  status: VenueStatus;
  halls: number;
  owner: boolean;
  /** The owner has every one. */
  permissions: string[];
}
export interface HalfView {
  state: HalfState;
  /** What takes it: a full day takes both halves. */
  session: SessionName | null;
  booking: { id: string; orderNo: number; customerName: string; guests: number | null; status: HallStatus; due: number; overdue: boolean } | null;
  /** Blocked: why. */
  note: string | null;
  /** Blocked: who. */
  by: string | null;
}
export interface DeskHall {
  id: string;
  name: string;
  status: LiveOrPaused;
  sessions: SessionView[];
  days: { date: string; am: HalfView; pm: HalfView }[];
}
export interface DeskCalendar {
  venue: { id: string; name: string };
  month: string;
  halls: DeskHall[];
  totals: { booked: number; blocked: number };
}
export interface BlockInput {
  hallId: string;
  date: string;
  session: SessionName;
  note?: string;
}
export type UnblockInput = Omit<BlockInput, "note">;
export interface DeskBooking extends BookingFields {
  /** The phone shows once the advance is paid. */
  customer: { name: string; phone: string | null };
  vendorShare: number;
  /** Paid, not cancelled, and not over. */
  canCancel: boolean;
  /** The balance is overdue: cancelling refunds what the customer would get cancelling today. */
  canCancelUnpaid: boolean;
  /** The event is over and the deposit hasn't gone back: damage can be reported. */
  canClaimDeposit: boolean;
}
export interface DepositClaimInput {
  amount: number;
  reason: string;
}
export type DeskBookingsView = "upcoming" | "past" | "all";

// The console.

/** A deposit a venue asked to keep part of. */
export interface ConsoleDeposit {
  id: string;
  orderNo: number;
  venue: { id: string; name: string };
  hall: string;
  business: BusinessRef;
  customer: { id: string; name: string };
  endAt: string;
  deposit: HallDeposit;
}
/** open: waiting for a decision. */
export type DepositsView = "open" | "decided";

export interface ConsoleVenue extends VenueCard {
  status: VenueStatus;
  vendorId: string;
  removal: { reason: string; at: string } | null;
  createdAt: string;
}
export interface ConsoleVenueDetail {
  venue: VendorVenue;
  bookings: { upcoming: number; total: number; cancelled: number };
}

type Ok<R> = R extends { responses: infer Rs } ? Rs[keyof Rs & (200 | 201)] : never;
type Data<R> = Ok<R> extends { content: { "application/json": { data: infer D } } } ? D : never;
type Body<R> = R extends { requestBody?: { content: { "application/json": infer B } } } ? B : never;
type Query<R> = R extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;
type Item<T> = T extends readonly (infer I)[] ? I : T;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;
type V = VendorVenue;

/** Each line stops compiling when the backend changes that shape; `npm run api:types` then shows what moved. */
export type ContractChecks = [
  Assert<Same<HallsRulesView, Data<paths["/v1/halls/rules"]["get"]>>>,
  Assert<Same<VenueCard, Item<Data<paths["/v1/halls/"]["get"]>>>>,
  Assert<Same<VenueFilters, Omit<Query<paths["/v1/halls/"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<VenueDetail, Data<paths["/v1/halls/{id}"]["get"]>>>,
  Assert<Same<HallCalendar, Data<paths["/v1/halls/halls/{id}/calendar"]["get"]>>>,
  Assert<Same<CalendarQuery, Query<paths["/v1/halls/halls/{id}/calendar"]["get"]>>>,
  Assert<Same<Offers, Data<paths["/v1/halls/halls/{id}/offers"]["post"]>>>,
  Assert<Same<OffersInput, Body<paths["/v1/halls/halls/{id}/offers"]["post"]>>>,
  Assert<Same<Placed, Data<paths["/v1/halls/halls/{id}/book"]["post"]>>>,
  Assert<Same<BookInput, Body<paths["/v1/halls/halls/{id}/book"]["post"]>>>,
  Assert<Same<HallBooking, Item<Data<paths["/v1/halls/orders"]["get"]>>>>,
  Assert<Same<{ view?: MyBookingsView }, Omit<Query<paths["/v1/halls/orders"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<HallBooking, Data<paths["/v1/halls/orders/{id}"]["get"]>>>,
  Assert<Same<{ checkoutUrl: string }, Data<paths["/v1/halls/orders/{id}/pay"]["post"]>>>,
  Assert<Same<{ returnTo: string }, Body<paths["/v1/halls/orders/{id}/pay"]["post"]>>>,
  Assert<Same<{ checkoutUrl: string }, Data<paths["/v1/halls/orders/{id}/pay-balance"]["post"]>>>,
  Assert<Same<{ returnTo: string }, Body<paths["/v1/halls/orders/{id}/pay-balance"]["post"]>>>,
  Assert<Same<HallBooking, Data<paths["/v1/halls/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<{ reason?: string }, Body<paths["/v1/halls/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<Visit, Item<Data<paths["/v1/halls/visits"]["get"]>>>>,
  Assert<Same<Visit, Data<paths["/v1/halls/visits/{id}/cancel"]["post"]>>>,
  Assert<Same<Visit, Data<paths["/v1/halls/{id}/visits"]["post"]>>>,
  Assert<Same<VisitInput, Body<paths["/v1/halls/{id}/visits"]["post"]>>>,
  Assert<Same<V, Item<Data<paths["/v1/vendor/halls/businesses/{id}/venues"]["get"]>>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/businesses/{id}/venues"]["post"]>>>,
  Assert<Same<VenueInput, Body<paths["/v1/vendor/halls/businesses/{id}/venues"]["post"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/venues/{id}"]["get"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/venues/{id}"]["patch"]>>>,
  Assert<Same<VenuePatch, Body<paths["/v1/vendor/halls/venues/{id}"]["patch"]>>>,
  Assert<Same<{ done: true }, Data<paths["/v1/vendor/halls/venues/{id}"]["delete"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/venues/{id}/photos"]["post"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/venues/{id}/photos/{photoId}"]["delete"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/venues/{id}/publish"]["post"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/venues/{id}/halls"]["post"]>>>,
  Assert<Same<HallInput, Body<paths["/v1/vendor/halls/venues/{id}/halls"]["post"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/halls/{id}"]["patch"]>>>,
  Assert<Same<HallPatch, Body<paths["/v1/vendor/halls/halls/{id}"]["patch"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/halls/{id}"]["delete"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/halls/{id}/photos"]["post"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/halls/{id}/photos/{photoId}"]["delete"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/venues/{id}/packages"]["post"]>>>,
  Assert<Same<PackageInput, Body<paths["/v1/vendor/halls/venues/{id}/packages"]["post"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/packages/{id}"]["patch"]>>>,
  Assert<Same<PackagePatch, Body<paths["/v1/vendor/halls/packages/{id}"]["patch"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/packages/{id}"]["delete"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/venues/{id}/add-ons"]["post"]>>>,
  Assert<Same<AddOnInput, Body<paths["/v1/vendor/halls/venues/{id}/add-ons"]["post"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/add-ons/{id}"]["patch"]>>>,
  Assert<Same<AddOnPatch, Body<paths["/v1/vendor/halls/add-ons/{id}"]["patch"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/halls/add-ons/{id}"]["delete"]>>>,
  Assert<Same<DeskVenue, Item<Data<paths["/v1/halls/desk/venues"]["get"]>>>>,
  Assert<Same<DeskCalendar, Data<paths["/v1/halls/desk/venues/{id}/calendar"]["get"]>>>,
  Assert<Same<{ done: number }, Data<paths["/v1/halls/desk/block"]["post"]>>>,
  Assert<Same<BlockInput, Body<paths["/v1/halls/desk/block"]["post"]>>>,
  Assert<Same<{ done: number }, Data<paths["/v1/halls/desk/unblock"]["post"]>>>,
  Assert<Same<UnblockInput, Body<paths["/v1/halls/desk/unblock"]["post"]>>>,
  Assert<Same<DeskBooking, Item<Data<paths["/v1/halls/desk/venues/{id}/bookings"]["get"]>>>>,
  Assert<Same<{ view?: DeskBookingsView }, Omit<Query<paths["/v1/halls/desk/venues/{id}/bookings"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<DeskBooking, Data<paths["/v1/halls/desk/orders/{id}"]["get"]>>>,
  Assert<Same<DeskBooking, Data<paths["/v1/halls/desk/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<{ reason: string }, Body<paths["/v1/halls/desk/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<DeskBooking, Data<paths["/v1/halls/desk/orders/{id}/cancel-unpaid"]["post"]>>>,
  Assert<Same<{ reason?: string }, Body<paths["/v1/halls/desk/orders/{id}/cancel-unpaid"]["post"]>>>,
  Assert<Same<Visit, Item<Data<paths["/v1/halls/desk/venues/{id}/visits"]["get"]>>>>,
  Assert<Same<{ view?: VisitsView }, Omit<Query<paths["/v1/halls/desk/venues/{id}/visits"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<Visit, Data<paths["/v1/halls/desk/visits/{id}/accept"]["post"]>>>,
  Assert<Same<AcceptVisitInput, Body<paths["/v1/halls/desk/visits/{id}/accept"]["post"]>>>,
  Assert<Same<Visit, Data<paths["/v1/halls/desk/visits/{id}/decline"]["post"]>>>,
  Assert<Same<{ note: string }, Body<paths["/v1/halls/desk/visits/{id}/decline"]["post"]>>>,
  Assert<Same<DeskBooking, Data<paths["/v1/halls/desk/orders/{id}/deposit-claim"]["post"]>>>,
  Assert<Same<DepositClaimInput, Body<paths["/v1/halls/desk/orders/{id}/deposit-claim"]["post"]>>>,
  Assert<Same<ConsoleDeposit, Item<Data<paths["/v1/ruxstar/halls/deposits"]["get"]>>>>,
  Assert<Same<ConsoleDeposit, Data<paths["/v1/ruxstar/halls/deposits/{id}/decide"]["post"]>>>,
  Assert<Same<{ keep: number; note: string }, Body<paths["/v1/ruxstar/halls/deposits/{id}/decide"]["post"]>>>,
  Assert<Same<ConsoleVenue, Item<Data<paths["/v1/ruxstar/halls/venues"]["get"]>>>>,
  Assert<Same<ConsoleVenueDetail, Data<paths["/v1/ruxstar/halls/venues/{id}"]["get"]>>>,
  Assert<Same<{ venue: VendorVenue; refunded: number }, Data<paths["/v1/ruxstar/halls/venues/{id}/take-down"]["post"]>>>,
  Assert<Same<HallsRules, NonNullable<Item<Data<paths["/v1/ruxstar/modules"]["get"]>>["hallsRules"]>>>,
];
