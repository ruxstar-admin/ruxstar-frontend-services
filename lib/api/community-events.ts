/**
 * Events a community runs, for its admins and posters. The same shapes as an organiser's events, so the organiser's
 * screens serve both (checked at the end of this file). Free events work in any community; paid ticket types only in a
 * college or club whose institution is verified and has a bank account, and the API says so otherwise. Customers book
 * through the usual event page and checkout.
 */

import { signedIn } from "./account";
import { api, unwrap } from "./client";
import { postPoster, type Booking, type BookingStatus, type EventCard, type EventInput, type EventPatch, type ScanResult, type VendorEvent } from "./events";
import type { paths } from "./schema";
import type { Page } from "./social";

export type EventVisibility = VendorEvent["visibility"];
/** `members`: only the community's members see it and book. */
export type CommunityEventInput = EventInput & { visibility?: EventVisibility };
/** A row in the community's list: drafts and cancelled ones too, for its admins and posters. */
export type CommunityEventRow = EventCard & { status: VendorEvent["status"] };

const at = (communityId: string, eventId: string) => ({ params: { path: { id: communityId, eventId } } });
const keyed = (key: string) => ({ headers: { "Idempotency-Key": key } });

/** Up to 100, soonest first. Members-only ones show to its members. */
export const communityEvents = async (communityId: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/social/communities/{id}/events", { params: { path: { id: communityId } } })))).data;

/** Starts as a draft. */
export const createCommunityEvent = async (communityId: string, body: CommunityEventInput, key: string) =>
  (await signedIn(() => unwrap(api.POST("/v1/social/communities/{id}/events", { params: { path: { id: communityId } }, body, ...keyed(key) })))).data;

export const getCommunityEvent = async (communityId: string, eventId: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/social/communities/{id}/events/{eventId}", at(communityId, eventId))))).data;

export const updateCommunityEvent = async (communityId: string, eventId: string, body: EventPatch) =>
  (await signedIn(() => unwrap(api.PATCH("/v1/social/communities/{id}/events/{eventId}", { ...at(communityId, eventId), body })))).data;

/** Drafts only. */
export const deleteCommunityEvent = async (communityId: string, eventId: string) => {
  await signedIn(() => unwrap(api.DELETE("/v1/social/communities/{id}/events/{eventId}", at(communityId, eventId))));
};

export const setCommunityPoster = (communityId: string, eventId: string, photo: Blob) =>
  signedIn(() => postPoster(`/v1/social/communities/${encodeURIComponent(communityId)}/events/${encodeURIComponent(eventId)}/photo`, photo));

export const publishCommunityEvent = async (communityId: string, eventId: string, key: string) =>
  (await signedIn(() => unwrap(api.POST("/v1/social/communities/{id}/events/{eventId}/publish", { ...at(communityId, eventId), ...keyed(key) })))).data;

/** Everyone who paid gets a full refund. */
export const cancelCommunityEvent = async (communityId: string, eventId: string, reason: string, key: string) =>
  (
    await signedIn(() =>
      unwrap(api.POST("/v1/social/communities/{id}/events/{eventId}/cancel", { ...at(communityId, eventId), body: { reason }, ...keyed(key) })),
    )
  ).data;

export const communityEventAttendees = async (communityId: string, eventId: string, status: BookingStatus, cursor?: string): Promise<Page<Booking>> => {
  const res = await signedIn(() =>
    unwrap(api.GET("/v1/social/communities/{id}/events/{eventId}/attendees", { params: { path: { id: communityId, eventId }, query: { status, cursor } } })),
  );
  return { items: res.data, nextCursor: res.meta.nextCursor ?? null };
};

/** The QR code the camera read, or the six letters typed in. */
export const checkInCommunityTicket = async (communityId: string, eventId: string, ticket: { qr: string } | { code: string }) =>
  (await signedIn(() => unwrap(api.POST("/v1/social/communities/{id}/events/{eventId}/checkin", { ...at(communityId, eventId), body: ticket })))).data;

type Ok<R> = R extends { responses: infer Rs } ? Rs[keyof Rs & (200 | 201)] : never;
type Data<R> = Ok<R> extends { content: { "application/json": { data: infer D } } } ? D : never;
type Body<R> = R extends { requestBody?: { content: { "application/json": infer B } } } ? B : never;
type Item<T> = T extends readonly (infer I)[] ? I : T;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;
type P = paths;
type One = P["/v1/social/communities/{id}/events/{eventId}"];

/** Each line stops compiling when the backend changes that shape; the organiser's screens rely on them being the same. */
export type ContractChecks = [
  Assert<Same<CommunityEventRow, Item<Data<P["/v1/social/communities/{id}/events"]["get"]>>>>,
  Assert<Same<CommunityEventInput, Body<P["/v1/social/communities/{id}/events"]["post"]>>>,
  Assert<Same<VendorEvent, Data<P["/v1/social/communities/{id}/events"]["post"]>>>,
  Assert<Same<VendorEvent, Data<One["get"]>>>,
  Assert<Same<VendorEvent, Data<One["patch"]>>>,
  Assert<Same<EventPatch, Body<One["patch"]>>>,
  Assert<Same<VendorEvent, Data<P["/v1/social/communities/{id}/events/{eventId}/photo"]["post"]>>>,
  Assert<Same<VendorEvent, Data<P["/v1/social/communities/{id}/events/{eventId}/publish"]["post"]>>>,
  Assert<Same<VendorEvent, Data<P["/v1/social/communities/{id}/events/{eventId}/cancel"]["post"]>>>,
  Assert<Same<Booking, Item<Data<P["/v1/social/communities/{id}/events/{eventId}/attendees"]["get"]>>>>,
  Assert<Same<ScanResult, Data<P["/v1/social/communities/{id}/events/{eventId}/checkin"]["post"]>>>,
];
