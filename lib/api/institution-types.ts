/**
 * Institutions' API shapes (colleges, schools and coaching institutes), written from the backend's
 * `src/modules/social/institution-contracts.ts` and checked against the generated schema at the end of this file. Someone
 * asks for an institution's page with proof that they speak for it; Ruxstar verifies it and each representative. Students
 * ask to be linked and its representatives approve them; the institution earns a share of Ruxstar's commission on its
 * students' purchases, booked daily and closed monthly. Amounts are paise; times are ISO strings; months are India's `YYYY-MM`.
 */

import type { paths } from "./schema";

export type InstitutionType = "school" | "college" | "university" | "coaching" | "other";
/** Only `verified` ones are public, take students and earn a share. */
export type InstitutionStatus = "pending" | "verified" | "rejected" | "suspended";
export type RepStatus = "pending" | "verified" | "rejected" | "revoked";
export type StudentStatus = "requested" | "rejected" | "active" | "ended";
/** What a Ruxstar share rule matches on a purchase: the selling business's module, the business itself, or where it is. */
export type ShareRuleScope = "module" | "business" | "state" | "city" | "pincode";

export interface InstitutionPhoto {
  url: string;
  width: number;
  height: number;
  smaller: { url: string; width: number; height: number }[];
}

export interface Person {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
}

export interface InstitutionCard {
  id: string;
  name: string;
  type: InstitutionType;
  city: string;
  logo: InstitutionPhoto | null;
  status: InstitutionStatus;
  /** Its college community, made when Ruxstar verifies it. Null before. */
  communityId: string | null;
}

export interface Institution extends InstitutionCard {
  address: string;
  about: string;
  website: string | null;
  registrationNo: string | null;
  cover: InstitutionPhoto | null;
  /** Why Ruxstar turned it down or put it on hold. */
  reason: string | null;
  studentCount: number;
  clubCount: number;
  me: {
    /** Only verified representatives manage the page. */
    representative: RepStatus | null;
    /** `active`: you are its linked student. */
    student: "requested" | "active" | null;
    /** Your latest request was turned down. Null once you ask again or were linked since. */
    studentRejection: { reason: string | null; at: string } | null;
  };
  createdAt: string;
}

export interface InstitutionFilters {
  /** The start of the name. */
  q?: string;
  city?: string;
  type?: InstitutionType;
}

export interface MyInstitutions {
  /** The one institution you are a linked student of. */
  student: { institution: InstitutionCard; since: string; rollNo: string | null; course: string | null; year: number | null } | null;
  requests: { id: string; institution: InstitutionCard; requestedAt: string }[];
  /** Up to 5 whose representatives turned down your latest request, most recent first. */
  turnedDown: { id: string; institution: InstitutionCard; reason: string | null; decidedAt: string }[];
  representing: { institution: InstitutionCard; status: RepStatus }[];
}

/** Proof only the Ruxstar team sees. Photos come from POST /social/media. */
interface ProofInput {
  designation: string;
  officialEmail?: string;
  proof: string;
  proofPhotoIds?: string[];
}

export interface InstitutionInput extends ProofInput {
  name: string;
  type: InstitutionType;
  city: string;
  address: string;
  about?: string;
  website?: string;
  registrationNo?: string;
  logoId?: string;
  coverId?: string;
}

/** Null clears a field or takes a photo off. */
export interface InstitutionPatch {
  name?: string;
  type?: InstitutionType;
  city?: string;
  address?: string;
  about?: string;
  website?: string | null;
  registrationNo?: string | null;
  logoId?: string | null;
  coverId?: string | null;
}

export interface RepInput extends ProofInput {
  userId: string;
}
export interface RepProofInput {
  designation: string;
  officialEmail?: string | null;
  proof: string;
  proofPhotoIds?: string[];
}

export interface Rep {
  id: string;
  user: Person;
  designation: string;
  officialEmail: string | null;
  status: RepStatus;
  reason: string | null;
  createdAt: string;
}

/** Your own place among the representatives, whatever Ruxstar decided, with the proof only you and Ruxstar see. */
export interface MyRep extends Rep {
  proof: string;
  proofPhotos: InstitutionPhoto[];
}

export type JoinInput = Body<P["/v1/social/institutions/{id}/join"]["post"]>;
/** What a student lets the college see while linked. */
export type ConsentScope = NonNullable<JoinInput["consentScope"]>[number];
export type RequestPatch = Body<P["/v1/social/institutions/{id}/requests/{requestId}"]["patch"]>;
export type CorrectionInput = Body<P["/v1/social/institutions/{id}/requests/{requestId}/request-correction"]["post"]>;
export type CorrectionField = NonNullable<CorrectionInput["fields"]>[number];
export type StudentLink = Data<P["/v1/social/institutions/{id}/join"]["post"]>;
export type RosterMatch = NonNullable<StudentLink["rosterMatch"]>;
export type StudentAccess = Data<P["/v1/social/institutions/{id}/students/{userId}"]["get"]>;
export type RosterEntry = Item<Data<P["/v1/social/institutions/{id}/roster"]["get"]>>;
export type RosterStatus = RosterEntry["status"];
export type RosterRow = Body<P["/v1/social/institutions/{id}/roster"]["post"]>["rows"][number];
export type RosterUpload = Data<P["/v1/social/institutions/{id}/roster"]["post"]>;
export type RosterPatch = Body<P["/v1/social/institutions/{id}/roster/{entryId}"]["patch"]>;
export interface BankInput {
  holderName: string;
  accountNumber: string;
  ifsc: string;
}

export interface Earnings {
  balance: {
    /** Booked this month and not closed yet. Can be below zero after a refund. */
    pending: number;
    /** From closed months, not paid yet. */
    available: number;
    paidOut: number;
  };
  /** Of Ruxstar's commission, never of the platform fee. */
  sharePercent: number;
  /** Days from a student's first link that their purchases earn a share. */
  windowDays: number;
  bank: { holderName: string; last4: string; ifsc: string } | null;
}

/** A bank transfer Ruxstar made, as its representatives see it. */
export interface RepPayout {
  id: string;
  amount: number;
  utr: string;
  paidAt: string;
}

interface Totals {
  shares: number;
  clawbacks: number;
  /** Its share of tickets sold for its communities' events. */
  tickets: number;
  /** Shares less clawbacks, plus tickets. */
  net: number;
  count: number;
}
export interface StatementMonth {
  month: string;
  /** `closed`: its shares' net moved to the available balance. Ticket money is available as each event ends. */
  status: "open" | "closed";
  closedAt: string | null;
  totals: Totals;
}
export interface StatementEntry {
  id: string;
  /** `clawback` takes back a share after a refund. `tickets`: its money from a booking for one of its communities' events. */
  kind: "share" | "clawback" | "tickets";
  module: string;
  /** Minus for a clawback. */
  amount: number;
  commission: number;
  /** 0 on tickets. */
  percent: number;
  /** The version of the Ruxstar share rule that set `percent`. Null when the institution's own share did, and on tickets. */
  rule: { id: string; version: number; scope: ShareRuleScope; value: string } | null;
  purchasedAt: string;
  at: string;
  /** The Ruxstar team only. On tickets, the buyer. */
  student: { id: string; name: string } | null;
  /** On tickets only. */
  event: { id: string; title: string; orderNo: number; community: { id: string; name: string } } | null;
}
export interface Statement extends StatementMonth {
  entries: StatementEntry[];
}

// The console.

export interface ConsoleInstitutionRow extends InstitutionCard {
  createdAt: string;
}
export interface ConsoleInstitutionFilters {
  status?: InstitutionStatus;
  /** The start of the name. */
  q?: string;
  city?: string;
}
export interface ConsoleRep extends Rep {
  institution: { id: string; name: string; status: InstitutionStatus };
  proof: string;
  proofPhotos: InstitutionPhoto[];
  decidedAt: string | null;
}
export interface ConsoleInstitution extends Institution, Earnings {
  createdBy: Person;
  verifiedAt: string | null;
  representatives: ConsoleRep[];
}
export interface SharePatch {
  sharePercent?: number;
  windowDays?: number;
}
export interface BankFull {
  holderName: string;
  accountNumber: string;
  ifsc: string;
}
export interface MarkPaidInput {
  /** At most the available balance. */
  amount: number;
  utr: string;
  note?: string;
}
export interface InstitutionPayout {
  id: string;
  amount: number;
  utr: string;
  note: string | null;
  paidAt: string;
}
export interface SharesRun {
  shares: number;
  clawbacks: number;
  closed: number;
}

type Ok<R> = R extends { responses: infer Rs } ? Rs[keyof Rs & (200 | 201)] : never;
type Data<R> = Ok<R> extends { content: { "application/json": { data: infer D } } } ? D : never;
type Body<R> = R extends { requestBody?: { content: { "application/json": infer B } } } ? B : never;
type Query<R> = R extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;
type Item<T> = T extends readonly (infer I)[] ? I : T;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;
type P = paths;
type Club = Item<Data<P["/v1/social/communities/{id}"]["get"]>>;
type ClubInput = { name: string; about?: string };

/** Each line stops compiling when the backend changes that shape; `npm run api:types` then shows what moved. */
export type ContractChecks = [
  Assert<Same<InstitutionCard, Item<Data<P["/v1/social/institutions"]["get"]>>>>,
  Assert<Same<InstitutionFilters, Omit<Query<P["/v1/social/institutions"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<InstitutionInput, Body<P["/v1/social/institutions"]["post"]>>>,
  Assert<Same<Institution, Data<P["/v1/social/institutions"]["post"]>>>,
  Assert<Same<MyInstitutions, Data<P["/v1/social/institutions/me"]["get"]>>>,
  Assert<Same<Institution, Data<P["/v1/social/institutions/{id}"]["get"]>>>,
  Assert<Same<Institution, Data<P["/v1/social/institutions/{id}"]["patch"]>>>,
  Assert<Same<InstitutionPatch, Body<P["/v1/social/institutions/{id}"]["patch"]>>>,
  Assert<Same<Club, Item<Data<P["/v1/social/institutions/{id}/clubs"]["get"]>>>>,
  Assert<Same<Club, Data<P["/v1/social/institutions/{id}/clubs"]["post"]>>>,
  Assert<Same<ClubInput, Body<P["/v1/social/institutions/{id}/clubs"]["post"]>>>,
  Assert<Same<Rep, Item<Data<P["/v1/social/institutions/{id}/representatives"]["get"]>>>>,
  Assert<Same<Rep, Data<P["/v1/social/institutions/{id}/representatives"]["post"]>>>,
  Assert<Same<RepInput, Body<P["/v1/social/institutions/{id}/representatives"]["post"]>>>,
  Assert<Same<Rep, Data<P["/v1/social/institutions/{id}/representatives/me"]["put"]>>>,
  Assert<Same<MyRep, Data<P["/v1/social/institutions/{id}/representatives/me"]["get"]>>>,
  Assert<Same<RepPayout, Item<Data<P["/v1/social/institutions/{id}/payouts"]["get"]>>>>,
  Assert<Same<RepProofInput, Body<P["/v1/social/institutions/{id}/representatives/me"]["put"]>>>,
  Assert<Same<StudentLink, Data<P["/v1/social/institutions/{id}/join"]["post"]>>>,
  Assert<Same<{ done: true }, Data<P["/v1/social/institutions/{id}/leave"]["post"]>>>,
  Assert<Same<StudentLink, Item<Data<P["/v1/social/institutions/{id}/requests"]["get"]>>>>,
  Assert<Same<StudentLink, Item<Data<P["/v1/social/institutions/{id}/students"]["get"]>>>>,
  Assert<Same<StudentLink, Data<P["/v1/social/institutions/{id}/requests/{requestId}/approve"]["post"]>>>,
  Assert<Same<StudentLink, Data<P["/v1/social/institutions/{id}/requests/{requestId}/reject"]["post"]>>>,
  Assert<Same<{ reason?: string }, Body<P["/v1/social/institutions/{id}/requests/{requestId}/reject"]["post"]>>>,
  Assert<Same<{ done: true }, Data<P["/v1/social/institutions/{id}/students/{userId}"]["delete"]>>>,
  Assert<Same<Earnings, Data<P["/v1/social/institutions/{id}/earnings"]["get"]>>>,
  Assert<Same<Earnings, Data<P["/v1/social/institutions/{id}/bank"]["put"]>>>,
  Assert<Same<BankInput, Body<P["/v1/social/institutions/{id}/bank"]["put"]>>>,
  Assert<Same<StatementMonth, Item<Data<P["/v1/social/institutions/{id}/statements"]["get"]>>>>,
  Assert<Same<Statement, Data<P["/v1/social/institutions/{id}/statements/{month}"]["get"]>>>,
  Assert<Same<ConsoleInstitutionRow, Item<Data<P["/v1/ruxstar/institutions"]["get"]>>>>,
  Assert<Same<ConsoleInstitutionFilters, Omit<Query<P["/v1/ruxstar/institutions"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<ConsoleInstitution, Data<P["/v1/ruxstar/institutions/{id}"]["get"]>>>,
  Assert<Same<ConsoleInstitution, Data<P["/v1/ruxstar/institutions/{id}/verify"]["post"]>>>,
  Assert<Same<ConsoleInstitution, Data<P["/v1/ruxstar/institutions/{id}/reject"]["post"]>>>,
  Assert<Same<{ reason: string }, Body<P["/v1/ruxstar/institutions/{id}/reject"]["post"]>>>,
  Assert<Same<ConsoleInstitution, Data<P["/v1/ruxstar/institutions/{id}/suspend"]["post"]>>>,
  Assert<Same<{ reason: string }, Body<P["/v1/ruxstar/institutions/{id}/suspend"]["post"]>>>,
  Assert<Same<ConsoleInstitution, Data<P["/v1/ruxstar/institutions/{id}/restore"]["post"]>>>,
  Assert<Same<ConsoleInstitution, Data<P["/v1/ruxstar/institutions/{id}/share"]["patch"]>>>,
  Assert<Same<SharePatch, Body<P["/v1/ruxstar/institutions/{id}/share"]["patch"]>>>,
  Assert<Same<BankFull, Data<P["/v1/ruxstar/institutions/{id}/bank"]["get"]>>>,
  Assert<Same<StatementMonth, Item<Data<P["/v1/ruxstar/institutions/{id}/statements"]["get"]>>>>,
  Assert<Same<Statement, Data<P["/v1/ruxstar/institutions/{id}/statements/{month}"]["get"]>>>,
  Assert<Same<InstitutionPayout, Item<Data<P["/v1/ruxstar/institutions/{id}/payouts"]["get"]>>>>,
  Assert<Same<InstitutionPayout, Data<P["/v1/ruxstar/institutions/{id}/payouts"]["post"]>>>,
  Assert<Same<MarkPaidInput, Body<P["/v1/ruxstar/institutions/{id}/payouts"]["post"]>>>,
  Assert<Same<SharesRun, Data<P["/v1/ruxstar/institutions/shares/run"]["post"]>>>,
  Assert<Same<ConsoleRep, Item<Data<P["/v1/ruxstar/institution-reps"]["get"]>>>>,
  Assert<Same<{ status?: RepStatus }, Omit<Query<P["/v1/ruxstar/institution-reps"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<ConsoleRep, Data<P["/v1/ruxstar/institution-reps/{id}/verify"]["post"]>>>,
  Assert<Same<ConsoleRep, Data<P["/v1/ruxstar/institution-reps/{id}/reject"]["post"]>>>,
  Assert<Same<{ reason: string }, Body<P["/v1/ruxstar/institution-reps/{id}/reject"]["post"]>>>,
  Assert<Same<ConsoleRep, Data<P["/v1/ruxstar/institution-reps/{id}/revoke"]["post"]>>>,
  Assert<Same<{ reason: string }, Body<P["/v1/ruxstar/institution-reps/{id}/revoke"]["post"]>>>,
];
