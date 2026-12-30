/**
 * Gyms & fitness centres' API shapes, written from the backend's `src/modules/gym/contracts.ts` and checked against the
 * generated schema at the end of this file. A gym sells plans (1, 3, 6 or 12 months, a day pass, a trial) paid in full up
 * front; a membership can be frozen, shows a pass to scan at the desk, and counts check-ins. Amounts are paise; times are
 * ISO strings; days are India's `YYYY-MM-DD` and clocks India's `HH:MM`.
 */

import type { Hours } from "./appointments-types";
import type { InvoiceRef } from "./invoices";
import type { paths } from "./schema";

export type { Hours };

export type GymStatus = "draft" | "live" | "suspended";
export type Facility =
  | "cardio"
  | "weights"
  | "crossfit"
  | "functional"
  | "yoga"
  | "zumba"
  | "pilates"
  | "martial_arts"
  | "swimming_pool"
  | "steam_sauna"
  | "personal_training"
  | "diet_counselling"
  | "lockers"
  | "showers"
  | "air_conditioning"
  | "parking"
  | "wifi";
/** Month plans run by the calendar from the start date; a day pass is one day; a trial a few days, once per member and gym. */
export type PlanKind = "month_1" | "month_3" | "month_6" | "month_12" | "day_pass" | "trial";
export type MembershipStatus = "awaiting_payment" | "confirmed" | "cancelled";
/** Where it stands today. */
export type MembershipState = "awaiting_payment" | "upcoming" | "active" | "frozen" | "expired" | "cancelled" | "refunded";
export type CheckinResultKind = "checked_in" | "already" | "invalid" | "stale" | "other_gym" | "not_paid" | "cancelled" | "not_started" | "expired" | "frozen";
export type MyMembershipsView = "current" | "past";
export type MembersView = "active" | "expiring" | "upcoming" | "expired" | "all";

export interface GymPhoto {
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

/** What the console edits. */
export interface GymRules {
  holdMinutes: number;
  startAheadDays: number;
  /** A freeze starts at least this many days from today. */
  freezeLeadDays: number;
  maxFreezeDays: number;
  maxTrialDays: number;
  /** Days before a month plan ends that its member hears. */
  reminderDays: number[];
  maxGyms: number;
  maxTrainers: number;
}
export interface GymRulesView extends GymRules {
  commissionBps: number;
  platformFee: number;
}

export interface FacilityView {
  key: string;
  name: string;
}

export interface PlanView {
  kind: PlanKind;
  label: string;
  price: number;
  /** False: shown to the owner only, not sold. */
  enabled: boolean;
  freezeDays: number;
  /** Day pass 1, a trial its length, month plans 0. */
  days: number;
  perMonth: number | null;
}

export interface TrainerView {
  id: string;
  name: string;
  speciality: string | null;
  about: string | null;
}

interface CardFields {
  id: string;
  name: string;
  business: BusinessRef;
  city: string;
  address: string;
  photo: GymPhoto | null;
  facilities: FacilityView[];
  womenOnly: boolean;
  monthlyFrom: number | null;
  dayPass: number | null;
  trial: { price: number; days: number } | null;
  distanceKm: number | null;
}
export type GymCard = CardFields;

export interface GymFilters {
  city?: string;
  q?: string;
  womenOnly?: boolean;
  facility?: Facility;
  /** With `lng`: gyms near this point, nearest first, in one page. */
  lat?: number;
  lng?: number;
  radiusKm?: number;
}

export interface GymDetail extends CardFields {
  description: string | null;
  venue: { address: string; city: string; pincode: string | null; point: Point | null };
  photos: GymPhoto[];
  hours: Hours[];
  trainers: TrainerView[];
  plans: PlanView[];
  platformFee: number;
  startAheadDays: number;
  status: GymStatus;
  canJoin: boolean;
  whyNot: string | null;
  rating?: { average: number | null; count: number };
}

/** Training every day, on some weekdays, or on one date a month. */
export type Training = "day" | "week" | "month";
export interface TrainerPick {
  trainerId: string;
  every: Training;
  /** week: weekdays, 0 = Sunday. month: one date, 1 to 28. day: empty. */
  days: number[];
  /** HH:MM, while the gym is open. */
  time: string;
}
/** The trainer a member trains with. `when` reads "Mon, Wed at 7:00 am". */
export interface MemberTrainer {
  id: string;
  name: string;
  every: Training;
  days: number[];
  time: string;
  when: string;
  by: "customer" | "gym";
}

export interface JoinInput {
  plan: PlanKind;
  startDate: string;
  trainer?: TrainerPick;
  coupon?: string;
  returnTo: string;
}
export interface OffersInput {
  plan: PlanKind;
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
export interface AppliedCoupon {
  code: string;
  fundedBy: "ruxstar" | "vendor";
  label: string;
}
export interface FreezeInput {
  from: string;
  days: number;
}

export interface Freeze {
  from: string;
  to: string;
  days: number;
  /** The member came back before `to`. */
  endedEarly: boolean;
}

export type PaidBy = "cash" | "upi" | "card";

interface MembershipFields {
  id: string;
  orderNo: number;
  status: MembershipStatus;
  state: MembershipState;
  gym: { id: string; name: string; address: string; city: string; point: Point | null; photo: GymPhoto | null; suspended: boolean };
  business: BusinessRef;
  /** Paid at the gym, not on Ruxstar: `price` is 0 and there are no Ruxstar invoices. */
  offline: { paid: number | null; method: PaidBy | null } | null;
  plan: { kind: PlanKind; label: string; price: number; freezeDays: number; days: number };
  startDate: string;
  endDate: string;
  startAt: string;
  endAt: string;
  price: { items: number; discount: number; platformFee: number; total: number };
  coupon: AppliedCoupon | null;
  freezes: Freeze[];
  freezeDaysLeft: number;
  visits: number;
  lastVisitAt: string | null;
  trainer?: MemberTrainer | null;
  /** Paid and not over, at a gym that lists trainers. */
  canSetTrainer?: boolean;
  refund: { amount: number } | null;
  cancelledBy: "customer" | "gym" | "ruxstar" | null;
  refunds: { amount: number; status: "pending" | "done"; reason: string; at: string }[];
  reason: string | null;
  payBy: string | null;
  paymentPending: boolean;
  createdAt: string;
}

export interface Membership extends MembershipFields {
  /** Unpaid, or paid and not started yet. */
  canCancel: boolean;
  /** Everything but the platform fee, while it hasn't started. */
  refundIfCancelled: number | null;
  canFreeze: boolean;
  invoices?: InvoiceRef[];
  canReview?: boolean;
  reviewUntil?: string | null;
}

/** A free trial has no checkout link: it's confirmed at once. */
export interface Joined {
  membership: Membership;
  checkoutUrl: string | null;
}

/** A signed code that lasts a minute; ask again `refreshIn` seconds later. */
export interface Pass {
  code: string;
  expiresAt: string;
  refreshIn: number;
  state: MembershipState;
  checkedInToday: boolean;
}

export interface Checkin {
  id: string;
  day: string;
  at: string;
  method: "pass" | "desk";
  membershipId: string;
  orderNo: number;
  customerName: string;
  plan: string;
}

export interface DeskGym {
  id: string;
  name: string;
  business: BusinessRef;
  status: GymStatus;
  owner: boolean;
  permissions: string[];
}

/** Someone who joined and paid at the gym. */
export interface OfflineMemberInput {
  name: string;
  phone: string;
  plan: PlanKind;
  startDate: string;
  paid?: number | null;
  method?: PaidBy | null;
}

export interface DeskMembership extends MembershipFields {
  customer: { id: string; name: string; phone: string | null };
  vendorShare: number;
  /** Paid and not started yet. */
  canCancel: boolean;
  checkedInToday: boolean;
}

export interface CheckinResult {
  result: CheckinResultKind;
  message: string;
  member: { membershipId: string; orderNo: number; name: string; plan: string; endDate: string; visits: number } | null;
  checkedInAt: string | null;
}

export interface DeskStats {
  active: number;
  frozenToday: number;
  expiringIn7Days: number;
  upcoming: number;
  checkinsToday: number;
  checkinsThisWeek: number;
  joinedThisMonth: number;
}

export interface PlanInput {
  kind: PlanKind;
  price: number;
  enabled?: boolean;
  freezeDays?: number;
  days?: number;
}
export interface TrainerInput {
  name: string;
  speciality?: string | null;
  about?: string | null;
}
export interface GymInput {
  name: string;
  description?: string | null;
  venue: { address: string; city: string; pincode?: string | null; point?: Point | null };
  facilities?: Facility[];
  hours: Hours[];
  womenOnly?: boolean;
  trainers?: TrainerInput[];
  /** The whole list: a kind left out isn't sold. */
  plans?: PlanInput[];
}
export type GymPatch = Partial<GymInput>;

export interface VendorGym extends GymDetail {
  publishedAt: string | null;
  suspension: { reason: string; at: string } | null;
  missing: string[];
  members: { active: number; upcoming: number };
}

export interface ConsoleGym extends CardFields {
  status: GymStatus;
  vendorId: string;
  suspension: { reason: string; at: string } | null;
  createdAt: string;
}
export interface ConsoleGymDetail {
  gym: VendorGym;
  memberships: { active: number; upcoming: number; total: number; cancelled: number };
}

type Ok<R> = R extends { responses: infer Rs } ? Rs[keyof Rs & (200 | 201)] : never;
type Data<R> = Ok<R> extends { content: { "application/json": { data: infer D } } } ? D : never;
type Body<R> = R extends { requestBody?: { content: { "application/json": infer B } } } ? B : never;
type Query<R> = R extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;
type Item<T> = T extends readonly (infer I)[] ? I : T;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;
type V = VendorGym;

/** Each line stops compiling when the backend changes that shape; `npm run api:types` then shows what moved. */
export type ContractChecks = [
  Assert<Same<GymRulesView, Data<paths["/v1/gym/rules"]["get"]>>>,
  Assert<Same<FacilityView, Item<Data<paths["/v1/gym/facilities"]["get"]>>>>,
  Assert<Same<GymCard, Item<Data<paths["/v1/gym/"]["get"]>>>>,
  Assert<Same<GymFilters, Omit<Query<paths["/v1/gym/"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<GymDetail, Data<paths["/v1/gym/{id}"]["get"]>>>,
  Assert<Same<Offers, Data<paths["/v1/gym/{id}/offers"]["post"]>>>,
  Assert<Same<OffersInput, Body<paths["/v1/gym/{id}/offers"]["post"]>>>,
  Assert<Same<Joined, Data<paths["/v1/gym/{id}/join"]["post"]>>>,
  Assert<Same<JoinInput, Body<paths["/v1/gym/{id}/join"]["post"]>>>,
  Assert<Same<Membership, Item<Data<paths["/v1/gym/orders"]["get"]>>>>,
  Assert<Same<{ view?: MyMembershipsView }, Omit<Query<paths["/v1/gym/orders"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<Membership, Data<paths["/v1/gym/orders/{id}"]["get"]>>>,
  Assert<Same<{ checkoutUrl: string }, Data<paths["/v1/gym/orders/{id}/pay"]["post"]>>>,
  Assert<Same<{ returnTo: string }, Body<paths["/v1/gym/orders/{id}/pay"]["post"]>>>,
  Assert<Same<Membership, Data<paths["/v1/gym/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<{ reason?: string }, Body<paths["/v1/gym/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<Membership, Data<paths["/v1/gym/orders/{id}/trainer"]["post"]>>>,
  Assert<Same<{ trainer: TrainerPick | null }, Body<paths["/v1/gym/orders/{id}/trainer"]["post"]>>>,
  Assert<Same<DeskMembership, Data<paths["/v1/gym/desk/orders/{id}/trainer"]["post"]>>>,
  Assert<Same<Membership, Data<paths["/v1/gym/orders/{id}/freeze"]["post"]>>>,
  Assert<Same<FreezeInput, Body<paths["/v1/gym/orders/{id}/freeze"]["post"]>>>,
  Assert<Same<Membership, Data<paths["/v1/gym/orders/{id}/unfreeze"]["post"]>>>,
  Assert<Same<Pass, Data<paths["/v1/gym/orders/{id}/pass"]["get"]>>>,
  Assert<Same<Checkin, Item<Data<paths["/v1/gym/orders/{id}/checkins"]["get"]>>>>,
  Assert<Same<V, Item<Data<paths["/v1/vendor/gym/businesses/{id}/gyms"]["get"]>>>>,
  Assert<Same<V, Data<paths["/v1/vendor/gym/businesses/{id}/gyms"]["post"]>>>,
  Assert<Same<GymInput, Body<paths["/v1/vendor/gym/businesses/{id}/gyms"]["post"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/gym/gyms/{id}"]["get"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/gym/gyms/{id}"]["patch"]>>>,
  Assert<Same<GymPatch, Body<paths["/v1/vendor/gym/gyms/{id}"]["patch"]>>>,
  Assert<Same<{ done: true }, Data<paths["/v1/vendor/gym/gyms/{id}"]["delete"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/gym/gyms/{id}/photos"]["post"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/gym/gyms/{id}/photos/{photoId}"]["delete"]>>>,
  Assert<Same<V, Data<paths["/v1/vendor/gym/gyms/{id}/publish"]["post"]>>>,
  Assert<Same<DeskGym, Item<Data<paths["/v1/gym/desk/gyms"]["get"]>>>>,
  Assert<Same<DeskMembership, Item<Data<paths["/v1/gym/desk/gyms/{id}/members"]["get"]>>>>,
  Assert<Same<DeskMembership, Data<paths["/v1/gym/desk/gyms/{id}/members"]["post"]>>>,
  Assert<Same<OfflineMemberInput, Body<paths["/v1/gym/desk/gyms/{id}/members"]["post"]>>>,
  Assert<Same<{ view?: MembersView }, Omit<Query<paths["/v1/gym/desk/gyms/{id}/members"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<DeskMembership, Data<paths["/v1/gym/desk/orders/{id}"]["get"]>>>,
  Assert<Same<CheckinResult, Data<paths["/v1/gym/desk/gyms/{id}/checkins"]["post"]>>>,
  Assert<Same<{ code: string }, Body<paths["/v1/gym/desk/gyms/{id}/checkins"]["post"]>>>,
  Assert<Same<Checkin, Item<Data<paths["/v1/gym/desk/gyms/{id}/checkins"]["get"]>>>>,
  Assert<Same<{ date?: string }, Omit<Query<paths["/v1/gym/desk/gyms/{id}/checkins"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<CheckinResult, Data<paths["/v1/gym/desk/orders/{id}/checkin"]["post"]>>>,
  Assert<Same<DeskMembership, Data<paths["/v1/gym/desk/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<{ reason: string }, Body<paths["/v1/gym/desk/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<DeskStats, Data<paths["/v1/gym/desk/gyms/{id}/stats"]["get"]>>>,
  Assert<Same<ConsoleGym, Item<Data<paths["/v1/ruxstar/gym/gyms"]["get"]>>>>,
  Assert<Same<{ status?: GymStatus; q?: string }, Omit<Query<paths["/v1/ruxstar/gym/gyms"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<ConsoleGymDetail, Data<paths["/v1/ruxstar/gym/gyms/{id}"]["get"]>>>,
  Assert<Same<{ gym: VendorGym; refunded: number }, Data<paths["/v1/ruxstar/gym/gyms/{id}/suspend"]["post"]>>>,
  Assert<Same<{ reason: string }, Body<paths["/v1/ruxstar/gym/gyms/{id}/suspend"]["post"]>>>,
  Assert<Same<{ gym: VendorGym; refunded: number }, Data<paths["/v1/ruxstar/gym/gyms/{id}/reinstate"]["post"]>>>,
  Assert<Same<GymRules, NonNullable<Item<Data<paths["/v1/ruxstar/modules"]["get"]>>["gymRules"]>>>,
];
