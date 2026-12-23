import {
  cancelCommunityEvent,
  communityEventAttendees,
  createCommunityEvent,
  deleteCommunityEvent,
  getCommunityEvent,
  publishCommunityEvent,
  setCommunityPoster,
  updateCommunityEvent,
  type CommunityEventInput,
} from "@/lib/api/community-events";
import {
  cancelEvent,
  createEvent,
  deleteEvent,
  eventBookings,
  getVendorEvent,
  publishEvent,
  setPoster,
  updateEvent,
  type Booking,
  type BookingStatus,
  type EventPatch,
  type VendorEvent,
} from "@/lib/api/events";
import type { Page } from "@/lib/api/social";

/** Who runs the event: a business (with its id when known) or a community. Plain data, so server pages can pass it. */
export type EventHost = { kind: "business"; businessId?: string } | { kind: "community"; communityId: string };

/** The same editor, dashboard and bookings screens serve a business's events and a community's. */
export interface Organiser {
  host: EventHost;
  get(id: string): Promise<VendorEvent>;
  create(body: CommunityEventInput, key: string): Promise<VendorEvent>;
  update(id: string, body: EventPatch): Promise<VendorEvent>;
  poster(id: string, photo: Blob): Promise<VendorEvent>;
  publish(id: string, key: string): Promise<VendorEvent>;
  cancel(id: string, reason: string, key: string): Promise<VendorEvent>;
  remove(id: string): Promise<void>;
  bookings(id: string, status: BookingStatus, cursor?: string): Promise<Page<Booking>>;
  /** Its list of events; a business's comes from the event once it is loaded. */
  listHref(event?: VendorEvent): string;
  eventHref(id: string): string;
  editHref(id: string): string;
  bookingsHref(id: string): string;
  checkInHref(id: string): string;
}

function businessOrganiser(businessId?: string): Organiser {
  return {
    host: { kind: "business", businessId },
    get: getVendorEvent,
    create: (body, key) => createEvent(businessId!, body, key),
    update: updateEvent,
    poster: setPoster,
    publish: publishEvent,
    cancel: cancelEvent,
    remove: deleteEvent,
    bookings: eventBookings,
    listHref: (event) => {
      const id = event?.business?.id ?? businessId;
      return id ? `/vendor/businesses/${id}/events` : "/vendor/businesses";
    },
    eventHref: (id) => `/vendor/events/${id}`,
    editHref: (id) => `/vendor/events/${id}/edit`,
    bookingsHref: (id) => `/vendor/events/${id}/bookings`,
    checkInHref: (id) => `/gate/${id}`,
  };
}

function communityOrganiser(communityId: string): Organiser {
  const root = `/communities/${communityId}/events`;
  return {
    host: { kind: "community", communityId },
    get: (id) => getCommunityEvent(communityId, id),
    create: (body, key) => createCommunityEvent(communityId, body, key),
    update: (id, body) => updateCommunityEvent(communityId, id, body),
    poster: (id, photo) => setCommunityPoster(communityId, id, photo),
    publish: (id, key) => publishCommunityEvent(communityId, id, key),
    cancel: (id, reason, key) => cancelCommunityEvent(communityId, id, reason, key),
    remove: (id) => deleteCommunityEvent(communityId, id),
    bookings: (id, status, cursor) => communityEventAttendees(communityId, id, status, cursor),
    listHref: () => root,
    eventHref: (id) => `${root}/${id}`,
    editHref: (id) => `${root}/${id}/edit`,
    bookingsHref: (id) => `${root}/${id}/attendees`,
    checkInHref: (id) => `${root}/${id}/checkin`,
  };
}

export const organiserOf = (host: EventHost): Organiser =>
  host.kind === "community" ? communityOrganiser(host.communityId) : businessOrganiser(host.businessId);
