import { signedIn } from "./account";
import { API_URL, ApiError, type ApiErrorBody } from "./client";
import type {
  AcceptVisitInput,
  AddOnInput,
  AddOnPatch,
  DepositClaimInput,
  DepositsView,
  BlockInput,
  BookInput,
  ConsoleDeposit,
  ConsoleVenue,
  ConsoleVenueDetail,
  DeskBooking,
  DeskBookingsView,
  DeskCalendar,
  DeskVenue,
  HallBooking,
  HallCalendar,
  HallInput,
  HallPatch,
  HallsRulesView,
  MyBookingsView,
  Offers,
  OffersInput,
  PackageInput,
  PackagePatch,
  Placed,
  UnblockInput,
  VendorVenue,
  VenueCard,
  VenueDetail,
  VenueFilters,
  VenueInput,
  VenuePatch,
  VenueStatus,
  Visit,
  VisitInput,
  VisitsView,
} from "./halls-types";
import type { Page } from "./social";

export type * from "./halls-types";

type Query = Record<string, string | number | boolean | undefined>;
interface Call {
  query?: Query;
  body?: unknown;
  /** The raw file, sent as its own content type. */
  file?: Blob;
  key?: string;
}

/** A small typed fetch with the same headers, cookies and errors as `api`, which also sends raw photos. */
async function call<T>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, { query, body, file, key }: Call = {}): Promise<T> {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query ?? {})) if (value !== undefined && value !== "") search.set(name, String(value));
  const headers: Record<string, string> = { "X-Client": "web" };
  if (key) headers["Idempotency-Key"] = key;
  if (file) headers["Content-Type"] = file.type;
  else if (body !== undefined) headers["Content-Type"] = "application/json";
  const qs = search.toString();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}${qs ? `?${qs}` : ""}`, {
      method,
      credentials: "include",
      headers,
      body: file ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError(0, "NETWORK", "You seem to be offline. Check your connection and try again.");
  }
  const parsed = (await response.json().catch(() => null)) as (T & { error?: ApiErrorBody }) | null;
  const requestId = response.headers.get("x-request-id");
  if (response.ok && parsed) return parsed;
  if (parsed?.error) throw new ApiError(response.status, parsed.error.code, parsed.error.message, parsed.error.details, requestId);
  throw new ApiError(response.status, "INTERNAL", "Something went wrong on our side.", [], requestId);
}

const one = async <T>(method: Parameters<typeof call>[0], path: string, options?: Call) =>
  (await signedIn(() => call<{ data: T }>(method, path, options))).data;
const list = async <T>(path: string, query?: Query): Promise<Page<T>> => {
  const envelope = await signedIn(() => call<{ data: T[]; meta: { nextCursor?: string | null } }>("GET", path, { query }));
  return { items: envelope.data, nextCursor: envelope.meta?.nextCursor ?? null };
};
const enc = encodeURIComponent;

// Finding a venue and booking. These work signed out too, except offers, booking and site visits.

export const hallsRules = () => one<HallsRulesView>("GET", "/v1/halls/rules");

export const listVenues = (filters: VenueFilters, cursor?: string) => list<VenueCard>("/v1/halls/", { ...filters, cursor });

export const getVenue = (id: string) => one<VenueDetail>("GET", `/v1/halls/${enc(id)}`);

/** For the server: a live venue, cached for a minute. Null when it isn't there; the page then loads it in the browser. */
export async function fetchPublicVenue(id: string): Promise<VenueDetail | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  try {
    const res = await fetch(`${API_URL}/v1/halls/${id}`, { headers: { "X-Client": "web" }, next: { revalidate: 60 } });
    if (!res.ok) return null;
    const venue = ((await res.json()) as { data: VenueDetail }).data;
    return venue.status === "live" ? venue : null;
  } catch {
    return null;
  }
}

/** Every day of a month, with each session's price and whether it is free. */
export const hallCalendar = (hallId: string, month: string) => one<HallCalendar>("GET", `/v1/halls/halls/${enc(hallId)}/calendar`, { query: { month } });

export const bookingOffers = (hallId: string, body: OffersInput) => one<Offers>("POST", `/v1/halls/halls/${enc(hallId)}/offers`, { body });

/** Holds the session for the checkout. Pass the same key when retrying the same click. */
export const bookHall = (hallId: string, body: BookInput, key: string) => one<Placed>("POST", `/v1/halls/halls/${enc(hallId)}/book`, { body, key });

/** One open request per venue. */
export const requestVisit = (venueId: string, body: VisitInput, key: string) => one<Visit>("POST", `/v1/halls/${enc(venueId)}/visits`, { body, key });

// Your bookings and visits.

export const myHallBookings = (view: MyBookingsView, cursor?: string) => list<HallBooking>("/v1/halls/orders", { view, cursor });

export const getHallBooking = (id: string) => one<HallBooking>("GET", `/v1/halls/orders/${enc(id)}`);

/** A fresh checkout link while the session is still held. */
export const payHallBooking = (id: string, returnTo: string) => one<{ checkoutUrl: string }>("POST", `/v1/halls/orders/${enc(id)}/pay`, { body: { returnTo } });

export const payHallBalance = (id: string, returnTo: string, key: string) =>
  one<{ checkoutUrl: string }>("POST", `/v1/halls/orders/${enc(id)}/pay-balance`, { body: { returnTo }, key });

export const cancelHallBooking = (id: string, reason: string | undefined, key: string) =>
  one<HallBooking>("POST", `/v1/halls/orders/${enc(id)}/cancel`, { body: reason ? { reason } : {}, key });

export const myVisits = (cursor?: string) => list<Visit>("/v1/halls/visits", { cursor });

export const cancelVisit = (id: string, key: string) => one<Visit>("POST", `/v1/halls/visits/${enc(id)}/cancel`, { body: {}, key });

// The owner's setup.

export const businessVenues = (businessId: string, cursor?: string) => list<VendorVenue>(`/v1/vendor/halls/businesses/${enc(businessId)}/venues`, { cursor });

export const createVenue = (businessId: string, body: VenueInput, key: string) =>
  one<VendorVenue>("POST", `/v1/vendor/halls/businesses/${enc(businessId)}/venues`, { body, key });

export const vendorVenue = (id: string) => one<VendorVenue>("GET", `/v1/vendor/halls/venues/${enc(id)}`);

export const updateVenue = (id: string, body: VenuePatch) => one<VendorVenue>("PATCH", `/v1/vendor/halls/venues/${enc(id)}`, { body });

/** Drafts only. */
export const deleteVenue = (id: string) => one<{ done: true }>("DELETE", `/v1/vendor/halls/venues/${enc(id)}`);

/** JPEG, PNG or WebP up to 8 MB. The first photo is the cover. */
export const addVenuePhoto = (id: string, file: Blob) => one<VendorVenue>("POST", `/v1/vendor/halls/venues/${enc(id)}/photos`, { file });

export const removeVenuePhoto = (id: string, photoId: string) => one<VendorVenue>("DELETE", `/v1/vendor/halls/venues/${enc(id)}/photos/${enc(photoId)}`);

export const publishVenue = (id: string, key: string) => one<VendorVenue>("POST", `/v1/vendor/halls/venues/${enc(id)}/publish`, { key });

export const addHall = (venueId: string, body: HallInput, key: string) => one<VendorVenue>("POST", `/v1/vendor/halls/venues/${enc(venueId)}/halls`, { body, key });

export const updateHall = (hallId: string, body: HallPatch) => one<VendorVenue>("PATCH", `/v1/vendor/halls/halls/${enc(hallId)}`, { body });

/** Only without bookings still to come. */
export const removeHall = (hallId: string) => one<VendorVenue>("DELETE", `/v1/vendor/halls/halls/${enc(hallId)}`);

export const addHallPhoto = (hallId: string, file: Blob) => one<VendorVenue>("POST", `/v1/vendor/halls/halls/${enc(hallId)}/photos`, { file });

export const removeHallPhoto = (hallId: string, photoId: string) => one<VendorVenue>("DELETE", `/v1/vendor/halls/halls/${enc(hallId)}/photos/${enc(photoId)}`);

export const addPackage = (venueId: string, body: PackageInput, key: string) =>
  one<VendorVenue>("POST", `/v1/vendor/halls/venues/${enc(venueId)}/packages`, { body, key });

export const updatePackage = (packageId: string, body: PackagePatch) => one<VendorVenue>("PATCH", `/v1/vendor/halls/packages/${enc(packageId)}`, { body });

export const removePackage = (packageId: string) => one<VendorVenue>("DELETE", `/v1/vendor/halls/packages/${enc(packageId)}`);

export const addAddOn = (venueId: string, body: AddOnInput, key: string) => one<VendorVenue>("POST", `/v1/vendor/halls/venues/${enc(venueId)}/add-ons`, { body, key });

export const updateAddOn = (addOnId: string, body: AddOnPatch) => one<VendorVenue>("PATCH", `/v1/vendor/halls/add-ons/${enc(addOnId)}`, { body });

export const removeAddOn = (addOnId: string) => one<VendorVenue>("DELETE", `/v1/vendor/halls/add-ons/${enc(addOnId)}`);

// The desk: the owner, and team members with the module's permissions.

export const deskVenues = async () => (await list<DeskVenue>("/v1/halls/desk/venues")).items;

export const deskCalendar = (venueId: string, month: string) => one<DeskCalendar>("GET", `/v1/halls/desk/venues/${enc(venueId)}/calendar`, { query: { month } });

export const blockSession = (body: BlockInput, key: string) => one<{ done: number }>("POST", "/v1/halls/desk/block", { body, key });

export const unblockSession = (body: UnblockInput, key: string) => one<{ done: number }>("POST", "/v1/halls/desk/unblock", { body, key });

export const deskBookings = (venueId: string, view: DeskBookingsView, cursor?: string) =>
  list<DeskBooking>(`/v1/halls/desk/venues/${enc(venueId)}/bookings`, { view, cursor });

export const deskBooking = (id: string) => one<DeskBooking>("GET", `/v1/halls/desk/orders/${enc(id)}`);

/** The customer gets everything back, platform fee included. */
export const deskCancel = (id: string, reason: string, key: string) => one<DeskBooking>("POST", `/v1/halls/desk/orders/${enc(id)}/cancel`, { body: { reason }, key });

/** The balance is overdue: the customer gets back what cancelling today would give them. */
export const deskCancelUnpaid = (id: string, reason: string | undefined, key: string) =>
  one<DeskBooking>("POST", `/v1/halls/desk/orders/${enc(id)}/cancel-unpaid`, { body: reason ? { reason } : {}, key });

/** Asks Ruxstar to keep part of the deposit for damage, within 48 hours of the event. */
export const claimDeposit = (id: string, body: DepositClaimInput, key: string) => one<DeskBooking>("POST", `/v1/halls/desk/orders/${enc(id)}/deposit-claim`, { body, key });

export const deskVisits = (venueId: string, view: VisitsView, cursor?: string) => list<Visit>(`/v1/halls/desk/venues/${enc(venueId)}/visits`, { view, cursor });

/** Leave the time out to accept it as asked. */
export const acceptVisit = (id: string, body: AcceptVisitInput, key: string) => one<Visit>("POST", `/v1/halls/desk/visits/${enc(id)}/accept`, { body, key });

export const declineVisit = (id: string, note: string, key: string) => one<Visit>("POST", `/v1/halls/desk/visits/${enc(id)}/decline`, { body: { note }, key });

// The console.

export const consoleDeposits = (view: DepositsView, cursor?: string) => list<ConsoleDeposit>("/v1/ruxstar/halls/deposits", { view, cursor });

/** `keep` goes to the venue and the rest back to the customer. */
export const decideDeposit = (id: string, body: { keep: number; note: string }, key: string) =>
  one<ConsoleDeposit>("POST", `/v1/ruxstar/halls/deposits/${enc(id)}/decide`, { body, key });

export const consoleVenues = (filters: { status?: VenueStatus; q?: string }, cursor?: string) => list<ConsoleVenue>("/v1/ruxstar/halls/venues", { ...filters, cursor });

export const consoleVenue = (id: string) => one<ConsoleVenueDetail>("GET", `/v1/ruxstar/halls/venues/${enc(id)}`);

/** Refunds every booking still to come in full; the owner and the customers are told the reason. */
export const takeDownVenue = (id: string, reason: string, key: string) =>
  one<{ venue: VendorVenue; refunded: number }>("POST", `/v1/ruxstar/halls/venues/${enc(id)}/take-down`, { body: { reason }, key });
