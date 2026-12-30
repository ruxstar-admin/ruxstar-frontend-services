/**
 * Salon & Spa and Hospitals & Clinics' API shapes, written from the backend's `src/modules/appointments/contracts.ts` and
 * checked against the generated schema at the end of this file. Both modules have the same routes under their own path.
 * Amounts are paise; times are ISO strings; days are India's `YYYY-MM-DD` and clocks India's `HH:MM`, on a quarter hour.
 */

import type { InvoiceRef } from "./invoices";
import type { paths } from "./schema";

export type ApptModule = "salon" | "clinic";
/** 0 Sunday, 1 Monday … 6 Saturday, as the API counts. */
export type Weekday = number;
export type PlaceStatus = "draft" | "live" | "removed";
/** paused: shown but not bookable. */
export type LiveOrPaused = "live" | "paused";
export type ApptStatus = "awaiting_payment" | "confirmed" | "cancelled";
export type Arrival = "arrived" | "no_show" | null;
/** Salons only. A women's or men's filter also finds unisex salons. */
export type Audience = "women" | "men" | "unisex";
export type Gender = "female" | "male" | "other";
export type Amenity =
  | "parking"
  | "wheelchair"
  | "air_conditioning"
  | "wifi"
  | "waiting_area"
  | "washrooms"
  | "drinking_water"
  | "cards_upi"
  | "pharmacy"
  | "lab"
  | "home_visits"
  | "emergency";

export type TokenStatus = "waiting" | "called" | "done" | "skipped" | "cancelled";
/** One person's queue today. Numbers only, never names. */
export interface QueueHead {
  staff: { id: string; name: string; title: string | null };
  /** The token whose turn it is. */
  current: number | null;
  waiting: number;
  /** Roughly how long a new token waits. */
  waitMinutes: number;
  /** Why the queue is on hold. */
  paused: string | null;
}
/** GET /v1/{module}/{id}/queue. */
export interface PlaceQueue {
  place: { id: string; name: string };
  day: string;
  online: boolean;
  queues: (QueueHead & { canTake: boolean; whyNot: string | null })[];
}
export interface MyToken {
  id: string;
  place: { id: string; name: string };
  staff: { id: string; name: string };
  number: number;
  status: TokenStatus;
  current: number | null;
  ahead: number;
  waitMinutes: number;
  paused: string | null;
}
export interface QueueRules {
  online: boolean;
  perDay: number;
  minutes: number;
}
export interface DeskToken {
  id: string;
  number: number;
  name: string;
  phone: string | null;
  online: boolean;
  urgent: boolean;
  status: TokenStatus;
}
/** GET /v1/{module}/desk/places/{id}/queue. */
export interface DeskQueue {
  place: { id: string; name: string };
  day: string;
  rules: QueueRules;
  queues: (QueueHead & { tokens: DeskToken[] })[];
}
export interface WalkInInput {
  staffId: string;
  name: string;
  phone?: string;
  urgent?: boolean;
}
export type TokenAction = "skip" | "recall" | "done" | "urgent" | "cancel";

export interface Category {
  key: string;
  name: string;
}
export interface ApptPhoto {
  id: string;
  url: string;
  width: number;
  height: number;
}
export interface Point {
  lat: number;
  lng: number;
}
/** One open weekday. `close` can be 24:00 for midnight. */
export interface Hours {
  day: Weekday;
  open: string;
  close: string;
}

export interface ApptRules {
  refundFullHours: number;
  refundHalfHours: number;
  halfPercent: number;
  minFullHours: number;
  maxFullHours: number;
  holdMinutes: number;
  bookAheadDays: number;
  leadMinutes: number;
  maxServicesPerBooking: number;
  maxBufferMinutes: number;
  maxPlaces: number;
  maxServices: number;
  maxStaff: number;
}
export interface ApptRulesView extends ApptRules {
  commissionBps: number;
  platformFee: number;
}

// Places, as customers see them.

export interface ServiceView {
  id: string;
  name: string;
  description: string | null;
  category: Category;
  minutes: number;
  price: number;
  /** Who can do it; empty for everyone. */
  staffIds: string[];
  status: LiveOrPaused;
}
export interface StaffView {
  id: string;
  name: string;
  title: string | null;
  about: string | null;
  /** When they work; only the part inside the place's hours can be booked. */
  hours: Hours[];
  /** Customers at the same time. */
  seats?: number;
  status: LiveOrPaused;
}

export interface PlaceCard {
  id: string;
  module: ApptModule;
  name: string;
  business: { id: string; name: string };
  city: string;
  address: string;
  /** The first photo. */
  photo: ApptPhoto | null;
  /** Of its bookable services. */
  categories: Category[];
  amenities: Amenity[];
  audience: Audience | null;
  /** The lowest price of a bookable service. */
  priceFrom: number | null;
  /** Bookable services. */
  services: number;
  /** Bookable stylists or doctors. */
  staff: number;
}
export interface PlaceFilters {
  /** Clinics only: hospitals, or every other kind. Left out: both. */
  kind?: "clinic" | "hospital";
  city?: string;
  category?: string;
  audience?: Audience;
  q?: string;
}

export interface PlaceDetail extends PlaceCard {
  description: string | null;
  venue: { address: string; city: string; pincode: string | null; point: Point | null };
  photos: ApptPhoto[];
  hours: Hours[];
  bufferMinutes: number;
  /** Clinics: the registration number. */
  registration: string | null;
  /** Bookable and paused, in the place's order. */
  serviceList: ServiceView[];
  staffList: StaffView[];
  refunds: { fullHours: number; halfHours: number; halfPercent: number };
  /** The refund rule in one sentence. */
  refundRule: string;
  /** Customers can change the time once, up to this many hours before. Null: never. */
  changeHours?: 12 | 24 | null;
  changeRule?: string | null;
  platformFee: number;
  status: PlaceStatus;
  canBook: boolean;
  whyNot: string | null;
  rating?: { average: number | null; count: number };
}

export interface StaffRef {
  id: string;
  name: string;
  title: string | null;
}
export interface TimeOption {
  startAt: string;
  endAt: string;
  start: string;
  end: string;
  free: boolean;
  /** Who is free then; with `staffId`, just them. */
  staffIds: string[];
}
export interface Times {
  date: string;
  /** The services back to back. */
  minutes: number;
  items: number;
  /** False when nobody who does these services works that day. */
  open: boolean;
  bookable: boolean;
  /** Who can do every one of the services. */
  staff: StaffRef[];
  /** Start times from the soonest allowed, in order. */
  times: TimeOption[];
}
export interface TimesQuery {
  date?: string;
  /** Ids, comma-separated, in the order they're done. */
  services: string;
  staffId?: string;
}

// Booking.

/** Clinics need it; salons don't take it. */
export interface PatientInput {
  name: string;
  age: number;
  gender: Gender;
  /** False when booking for someone else, such as a child or parent. */
  forSelf: boolean;
  /** Only the clinic sees it. */
  reason?: string | null;
}
export interface BookInput {
  serviceIds: string[];
  /** Leave out or null for whoever is free. */
  staffId?: string | null;
  startAt: string;
  note?: string | null;
  patient?: PatientInput;
  coupon?: string;
  returnTo: string;
}
export interface OffersInput {
  serviceIds: string[];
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
export interface Patient {
  name: string;
  age: number;
  gender: Gender;
  forSelf: boolean;
  reason: string | null;
}

interface BookingFields {
  id: string;
  orderNo: number;
  module: ApptModule;
  status: ApptStatus;
  place: { id: string; name: string; address: string; city: string; point: Point | null; photo: ApptPhoto | null; removed: boolean };
  staff: StaffRef;
  /** The customer let the place pick whoever was free. */
  anyStaff: boolean;
  business: { id: string; name: string };
  services: { id: string; name: string; category: Category; minutes: number; price: number }[];
  minutes: number;
  startAt: string;
  endAt: string;
  note: string | null;
  patient: Patient | null;
  price: { items: number; discount: number; platformFee: number; total: number };
  coupon: AppliedCoupon | null;
  refundRule: string;
  /** Cancelled: what came back. */
  refund: Money | null;
  cancelledBy: "customer" | "place" | "ruxstar" | null;
  refunds: { amount: number; status: "pending" | "done"; reason: string; at: string }[];
  arrival: Arrival;
  reason: string | null;
  /** Unpaid, the time goes back after this. */
  payBy: string | null;
  paymentPending: boolean;
  /** The customer changed the time; when it was before. */
  movedFrom?: string | null;
  createdAt: string;
}
export interface Appointment extends BookingFields {
  /** It hasn't started, or it is unpaid. */
  canCancel: boolean;
  /** What cancelling it now gives back. */
  refundIfCancelled: Money | null;
  /** The customer's one change of time. */
  change?: { allowed: boolean; until: string | null; used: boolean; note: string };
  invoices?: InvoiceRef[];
  canReview?: boolean;
  reviewUntil?: string | null;
}
export interface Placed {
  booking: Appointment;
  checkoutUrl: string;
}
export type MyAppointmentsView = "current" | "past";

// The owner's setup.

export interface VenueInput {
  address: string;
  city: string;
  pincode?: string | null;
  point?: Point | null;
}
export interface PlaceInput {
  name: string;
  description?: string | null;
  venue: VenueInput;
  amenities?: Amenity[];
  /** One entry per open weekday; leave a day out to close it. */
  hours: Hours[];
  /** Kept free after each appointment, in quarter hours. */
  bufferMinutes?: number;
  refunds?: { fullHours: number; halfHours: number };
  changeHours?: 12 | 24 | null;
  audience?: Audience | null;
  registration?: string | null;
}
export type PlacePatch = Partial<PlaceInput>;
export interface ServiceInput {
  name: string;
  description?: string | null;
  category: string;
  minutes: number;
  price: number;
  /** Empty or left out for everyone. */
  staffIds?: string[];
  status?: LiveOrPaused;
}
export type ServicePatch = Partial<ServiceInput>;
export interface StaffInput {
  name: string;
  title?: string | null;
  about?: string | null;
  /** Leave a day out for a day off. */
  hours: Hours[];
  /** Customers at the same time, 1 to 20. */
  seats?: number;
  status?: LiveOrPaused;
}
export type StaffPatch = Partial<StaffInput>;

export interface VendorPlace extends PlaceDetail {
  publishedAt: string | null;
  removal: { reason: string; at: string } | null;
  /** What it needs before it can be published. */
  missing: string[];
  /** Paid appointments still to come. */
  upcoming: number;
}

// The desk: the owner and their team.

export interface DeskPlace {
  id: string;
  module: ApptModule;
  name: string;
  business: { id: string; name: string };
  status: PlaceStatus;
  staff: number;
  owner: boolean;
  /** The owner has every one. */
  permissions: string[];
}
export interface BoardBooking {
  id: string;
  orderNo: number;
  customerName: string;
  /** Null while unpaid. */
  customerPhone: string | null;
  status: ApptStatus;
  arrival: Arrival;
  services: string[];
  startAt: string;
  endAt: string;
  /** The staff member is free again: the end and the place's gap. */
  heldUntil: string;
  /** Unpaid, the time goes back after this. */
  payBy: string | null;
  /** Which of the person's places it has, from 1. */
  seat?: number;
  patient: { name: string; age: number; gender: Gender } | null;
}
export interface BoardBlock {
  startAt: string;
  endAt: string;
  note: string | null;
  by: string | null;
}
export interface BoardStaff {
  id: string;
  name: string;
  title: string | null;
  status: LiveOrPaused;
  /** Customers at the same time. */
  seats?: number;
  /** Null on their day off. */
  window: { open: string; close: string; startAt: string; endAt: string } | null;
  /** Paid ones, and unpaid ones someone is paying for now. */
  bookings: BoardBooking[];
  blocks: BoardBlock[];
}
export interface Board {
  place: { id: string; name: string };
  date: string;
  staff: BoardStaff[];
  totals: { booked: number; arrived: number; noShow: number; blockedMinutes: number };
}
export interface BlockInput {
  staffId: string;
  startAt: string;
  endAt: string;
  note?: string;
}
export type UnblockInput = Omit<BlockInput, "note">;
export interface DeskAppointment extends BookingFields {
  customer: { name: string; phone: string | null };
  vendorShare: number;
  /** Paid, not cancelled, and not over. */
  canCancel: boolean;
}
export type DeskBookingsView = "upcoming" | "past" | "all";

// The console.

export interface ConsolePlace extends PlaceCard {
  status: PlaceStatus;
  vendorId: string;
  removal: { reason: string; at: string } | null;
  createdAt: string;
}
export interface ConsolePlaceDetail {
  place: VendorPlace;
  bookings: { upcoming: number; total: number; cancelled: number };
}

type Ok<R> = R extends { responses: infer Rs } ? Rs[keyof Rs & (200 | 201)] : never;
type Data<R> = Ok<R> extends { content: { "application/json": { data: infer D } } } ? D : never;
type Body<R> = R extends { requestBody?: { content: { "application/json": infer B } } } ? B : never;
type Query<R> = R extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;
type Item<T> = T extends readonly (infer I)[] ? I : T;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;
/** Each path below stands for both modules' copies, so a check fails when either one moves. */
type M = ApptModule;

/** Each line stops compiling when the backend changes that shape; `npm run api:types` then shows what moved. */
export type ContractChecks = [
  Assert<Same<ApptRulesView, Data<paths[`/v1/${M}/rules`]["get"]>>>,
  Assert<Same<Category, Item<Data<paths[`/v1/${M}/categories`]["get"]>>>>,
  Assert<Same<PlaceCard, Item<Data<paths[`/v1/${M}/`]["get"]>>>>,
  Assert<Same<PlaceFilters, Omit<Query<paths[`/v1/${M}/`]["get"]>, "cursor" | "limit">>>,
  Assert<Same<PlaceDetail, Data<paths[`/v1/${M}/{id}`]["get"]>>>,
  Assert<Same<Times, Data<paths[`/v1/${M}/{id}/times`]["get"]>>>,
  Assert<Same<TimesQuery, Query<paths[`/v1/${M}/{id}/times`]["get"]>>>,
  Assert<Same<Offers, Data<paths[`/v1/${M}/{id}/offers`]["post"]>>>,
  Assert<Same<OffersInput, Body<paths[`/v1/${M}/{id}/offers`]["post"]>>>,
  Assert<Same<Placed, Data<paths[`/v1/${M}/{id}/book`]["post"]>>>,
  Assert<Same<BookInput, Body<paths[`/v1/${M}/{id}/book`]["post"]>>>,
  Assert<Same<Appointment, Item<Data<paths[`/v1/${M}/orders`]["get"]>>>>,
  Assert<Same<Appointment, Data<paths[`/v1/${M}/orders/{id}`]["get"]>>>,
  Assert<Same<{ checkoutUrl: string }, Data<paths[`/v1/${M}/orders/{id}/pay`]["post"]>>>,
  Assert<Same<Appointment, Data<paths[`/v1/${M}/orders/{id}/cancel`]["post"]>>>,
  Assert<Same<Times, Data<paths[`/v1/${M}/orders/{id}/times`]["get"]>>>,
  Assert<Same<Appointment, Data<paths[`/v1/${M}/orders/{id}/move`]["post"]>>>,
  Assert<Same<{ startAt: string }, Body<paths[`/v1/${M}/orders/{id}/move`]["post"]>>>,
  Assert<Same<VendorPlace, Item<Data<paths[`/v1/vendor/${M}/businesses/{id}/places`]["get"]>>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/businesses/{id}/places`]["post"]>>>,
  Assert<Same<PlaceInput, Body<paths[`/v1/vendor/${M}/businesses/{id}/places`]["post"]>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/places/{id}`]["get"]>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/places/{id}`]["patch"]>>>,
  Assert<Same<PlacePatch, Body<paths[`/v1/vendor/${M}/places/{id}`]["patch"]>>>,
  Assert<Same<{ done: true }, Data<paths[`/v1/vendor/${M}/places/{id}`]["delete"]>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/places/{id}/photos`]["post"]>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/places/{id}/photos/{photoId}`]["delete"]>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/places/{id}/publish`]["post"]>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/places/{id}/staff`]["post"]>>>,
  Assert<Same<StaffInput, Body<paths[`/v1/vendor/${M}/places/{id}/staff`]["post"]>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/staff/{id}`]["patch"]>>>,
  Assert<Same<StaffPatch, Body<paths[`/v1/vendor/${M}/staff/{id}`]["patch"]>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/staff/{id}`]["delete"]>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/places/{id}/services`]["post"]>>>,
  Assert<Same<ServiceInput, Body<paths[`/v1/vendor/${M}/places/{id}/services`]["post"]>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/services/{id}`]["patch"]>>>,
  Assert<Same<ServicePatch, Body<paths[`/v1/vendor/${M}/services/{id}`]["patch"]>>>,
  Assert<Same<VendorPlace, Data<paths[`/v1/vendor/${M}/services/{id}`]["delete"]>>>,
  Assert<Same<PlaceQueue, Data<paths[`/v1/${M}/{id}/queue`]["get"]>>>,
  Assert<Same<MyToken, Data<paths[`/v1/${M}/{id}/tokens`]["post"]>>>,
  Assert<Same<MyToken, Item<Data<paths[`/v1/${M}/tokens`]["get"]>>>>,
  Assert<Same<DeskQueue, Data<paths[`/v1/${M}/desk/places/{id}/queue`]["get"]>>>,
  Assert<Same<QueueRules, Body<paths[`/v1/${M}/desk/places/{id}/queue`]["put"]>>>,
  Assert<Same<WalkInInput, Body<paths[`/v1/${M}/desk/queue/walk-in`]["post"]>>>,
  Assert<Same<DeskPlace, Item<Data<paths[`/v1/${M}/desk/places`]["get"]>>>>,
  Assert<Same<Board, Data<paths[`/v1/${M}/desk/places/{id}/board`]["get"]>>>,
  Assert<Same<{ done: number }, Data<paths[`/v1/${M}/desk/time/block`]["post"]>>>,
  Assert<Same<BlockInput, Body<paths[`/v1/${M}/desk/time/block`]["post"]>>>,
  Assert<Same<{ done: number }, Data<paths[`/v1/${M}/desk/time/unblock`]["post"]>>>,
  Assert<Same<UnblockInput, Body<paths[`/v1/${M}/desk/time/unblock`]["post"]>>>,
  Assert<Same<DeskAppointment, Item<Data<paths[`/v1/${M}/desk/places/{id}/bookings`]["get"]>>>>,
  Assert<Same<DeskAppointment, Data<paths[`/v1/${M}/desk/orders/{id}`]["get"]>>>,
  Assert<Same<DeskAppointment, Data<paths[`/v1/${M}/desk/orders/{id}/cancel`]["post"]>>>,
  Assert<Same<{ reason: string }, Body<paths[`/v1/${M}/desk/orders/{id}/cancel`]["post"]>>>,
  Assert<Same<DeskAppointment, Data<paths[`/v1/${M}/desk/orders/{id}/arrival`]["post"]>>>,
  Assert<Same<{ status: "arrived" | "no_show" }, Body<paths[`/v1/${M}/desk/orders/{id}/arrival`]["post"]>>>,
  Assert<Same<ConsolePlace, Item<Data<paths[`/v1/ruxstar/${M}/places`]["get"]>>>>,
  Assert<Same<ConsolePlaceDetail, Data<paths[`/v1/ruxstar/${M}/places/{id}`]["get"]>>>,
  Assert<Same<{ place: VendorPlace; refunded: number }, Data<paths[`/v1/ruxstar/${M}/places/{id}/take-down`]["post"]>>>,
  Assert<Same<ApptRules, NonNullable<Item<Data<paths["/v1/ruxstar/modules"]["get"]>>[`${M}Rules`]>>>,
];
