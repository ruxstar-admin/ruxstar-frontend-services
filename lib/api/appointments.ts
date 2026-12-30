import { signedIn } from "./account";
import { API_URL, ApiError, type ApiErrorBody } from "./client";
import type { Page } from "./social";
import type {
  Appointment,
  ApptModule,
  ApptRulesView,
  BlockInput,
  Board,
  BookInput,
  Category,
  ConsolePlace,
  ConsolePlaceDetail,
  DeskAppointment,
  DeskBookingsView,
  DeskPlace,
  DeskQueue,
  DeskToken,
  MyToken,
  PlaceQueue,
  QueueRules,
  TokenAction,
  WalkInInput,
  MyAppointmentsView,
  Offers,
  OffersInput,
  PlaceCard,
  PlaceDetail,
  PlaceFilters,
  PlaceInput,
  PlacePatch,
  PlaceStatus,
  Placed,
  ServiceInput,
  ServicePatch,
  StaffInput,
  StaffPatch,
  Times,
  UnblockInput,
  VendorPlace,
} from "./appointments-types";

export type * from "./appointments-types";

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

// Finding a place and booking. These work signed out too, except offers and booking.

export const apptRules = (module: ApptModule) => one<ApptRulesView>("GET", `/v1/${module}/rules`);

export const listCategories = async (module: ApptModule) => (await list<Category>(`/v1/${module}/categories`)).items;

export const listPlaces = (module: ApptModule, filters: PlaceFilters, cursor?: string) => list<PlaceCard>(`/v1/${module}/`, { ...filters, cursor });

export const getPlace = (module: ApptModule, id: string) => one<PlaceDetail>("GET", `/v1/${module}/${enc(id)}`);

/** For the server: a live place, cached for a minute. Null when it isn't there; the page then loads it in the browser. */
export async function fetchPublicPlace(module: ApptModule, id: string): Promise<PlaceDetail | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  try {
    const res = await fetch(`${API_URL}/v1/${module}/${id}`, { headers: { "X-Client": "web" }, next: { revalidate: 60 } });
    if (!res.ok) return null;
    const place = ((await res.json()) as { data: PlaceDetail }).data;
    return place.status === "live" ? place : null;
  } catch {
    return null;
  }
}

/** Start times on a day for these services back to back, with anyone who does them all, or just `staffId`. */
export const placeTimes = (module: ApptModule, placeId: string, query: { date: string; serviceIds: string[]; staffId?: string }) =>
  one<Times>("GET", `/v1/${module}/${enc(placeId)}/times`, { query: { date: query.date, services: query.serviceIds.join(","), staffId: query.staffId } });

export const bookingOffers = (module: ApptModule, placeId: string, body: OffersInput) => one<Offers>("POST", `/v1/${module}/${enc(placeId)}/offers`, { body });

/** Holds the time for the checkout. Pass the same key when retrying the same click. */
export const bookPlace = (module: ApptModule, placeId: string, body: BookInput, key: string) =>
  one<Placed>("POST", `/v1/${module}/${enc(placeId)}/book`, { body, key });

// Your appointments.

export const myAppointments = (module: ApptModule, view: MyAppointmentsView, cursor?: string) => list<Appointment>(`/v1/${module}/orders`, { view, cursor });

export const getAppointment = (module: ApptModule, id: string) => one<Appointment>("GET", `/v1/${module}/orders/${enc(id)}`);

/** A fresh checkout link while the time is still held. */
export const payAppointment = (module: ApptModule, id: string, returnTo: string) =>
  one<{ checkoutUrl: string }>("POST", `/v1/${module}/orders/${enc(id)}/pay`, { body: { returnTo } });

export const cancelAppointment = (module: ApptModule, id: string, key: string) => one<Appointment>("POST", `/v1/${module}/orders/${enc(id)}/cancel`, { body: {}, key });

/** Start times this appointment can move to on a day: the same person and services. */
export const moveTimes = (module: ApptModule, id: string, date: string) => one<Times>("GET", `/v1/${module}/orders/${enc(id)}/times`, { query: { date } });

/** The one change of time. A time someone else has is a conflict, and nothing changes. */
export const moveAppointment = (module: ApptModule, id: string, startAt: string, key: string) =>
  one<Appointment>("POST", `/v1/${module}/orders/${enc(id)}/move`, { body: { startAt }, key });

// The owner's setup.

export const businessPlaces = (module: ApptModule, businessId: string, cursor?: string) =>
  list<VendorPlace>(`/v1/vendor/${module}/businesses/${enc(businessId)}/places`, { cursor });

export const createPlace = (module: ApptModule, businessId: string, body: PlaceInput, key: string) =>
  one<VendorPlace>("POST", `/v1/vendor/${module}/businesses/${enc(businessId)}/places`, { body, key });

export const vendorPlace = (module: ApptModule, id: string) => one<VendorPlace>("GET", `/v1/vendor/${module}/places/${enc(id)}`);

export const updatePlace = (module: ApptModule, id: string, body: PlacePatch) => one<VendorPlace>("PATCH", `/v1/vendor/${module}/places/${enc(id)}`, { body });

/** Drafts only. */
export const deletePlace = (module: ApptModule, id: string) => one<{ done: true }>("DELETE", `/v1/vendor/${module}/places/${enc(id)}`);

/** JPEG, PNG or WebP up to 8 MB. The first photo is the cover. */
export const addPlacePhoto = (module: ApptModule, id: string, file: Blob) => one<VendorPlace>("POST", `/v1/vendor/${module}/places/${enc(id)}/photos`, { file });

export const removePlacePhoto = (module: ApptModule, id: string, photoId: string) =>
  one<VendorPlace>("DELETE", `/v1/vendor/${module}/places/${enc(id)}/photos/${enc(photoId)}`);

export const publishPlace = (module: ApptModule, id: string, key: string) => one<VendorPlace>("POST", `/v1/vendor/${module}/places/${enc(id)}/publish`, { key });

export const addStaff = (module: ApptModule, placeId: string, body: StaffInput, key: string) =>
  one<VendorPlace>("POST", `/v1/vendor/${module}/places/${enc(placeId)}/staff`, { body, key });

export const updateStaff = (module: ApptModule, staffId: string, body: StaffPatch) => one<VendorPlace>("PATCH", `/v1/vendor/${module}/staff/${enc(staffId)}`, { body });

/** Only without appointments still to come. */
export const removeStaff = (module: ApptModule, staffId: string) => one<VendorPlace>("DELETE", `/v1/vendor/${module}/staff/${enc(staffId)}`);

export const addService = (module: ApptModule, placeId: string, body: ServiceInput, key: string) =>
  one<VendorPlace>("POST", `/v1/vendor/${module}/places/${enc(placeId)}/services`, { body, key });

export const updateService = (module: ApptModule, serviceId: string, body: ServicePatch) =>
  one<VendorPlace>("PATCH", `/v1/vendor/${module}/services/${enc(serviceId)}`, { body });

export const removeService = (module: ApptModule, serviceId: string) => one<VendorPlace>("DELETE", `/v1/vendor/${module}/services/${enc(serviceId)}`);

// The desk: the owner, and team members with the module's permissions.

export const deskPlaces = async (module: ApptModule) => (await list<DeskPlace>(`/v1/${module}/desk/places`)).items;

export const placeBoard = (module: ApptModule, placeId: string, date: string) => one<Board>("GET", `/v1/${module}/desk/places/${enc(placeId)}/board`, { query: { date } });

export const blockTime = (module: ApptModule, body: BlockInput, key: string) => one<{ done: number }>("POST", `/v1/${module}/desk/time/block`, { body, key });

export const unblockTime = (module: ApptModule, body: UnblockInput, key: string) => one<{ done: number }>("POST", `/v1/${module}/desk/time/unblock`, { body, key });

export const deskAppointments = (module: ApptModule, placeId: string, view: DeskBookingsView, cursor?: string) =>
  list<DeskAppointment>(`/v1/${module}/desk/places/${enc(placeId)}/bookings`, { view, cursor });

export const deskAppointment = (module: ApptModule, id: string) => one<DeskAppointment>("GET", `/v1/${module}/desk/orders/${enc(id)}`);

/** The customer gets everything back, platform fee included. */
export const deskCancel = (module: ApptModule, id: string, reason: string, key: string) =>
  one<DeskAppointment>("POST", `/v1/${module}/desk/orders/${enc(id)}/cancel`, { body: { reason }, key });

export const markArrival = (module: ApptModule, id: string, status: "arrived" | "no_show", key: string) =>
  one<DeskAppointment>("POST", `/v1/${module}/desk/orders/${enc(id)}/arrival`, { body: { status }, key });

// Same-day tokens.

/** Today's queues: numbers only. Works signed out. */
export const placeQueue = (module: ApptModule, placeId: string) => one<PlaceQueue>("GET", `/v1/${module}/${enc(placeId)}/queue`);
export const takeToken = (module: ApptModule, placeId: string, staffId: string, key: string) =>
  one<MyToken>("POST", `/v1/${module}/${enc(placeId)}/tokens`, { body: { staffId }, key });
export const myTokens = async (module: ApptModule) => (await list<MyToken>(`/v1/${module}/tokens`)).items;
export const cancelToken = (module: ApptModule, id: string, key: string) => one<MyToken>("POST", `/v1/${module}/tokens/${enc(id)}/cancel`, { body: {}, key });
export const deskQueue = (module: ApptModule, placeId: string) => one<DeskQueue>("GET", `/v1/${module}/desk/places/${enc(placeId)}/queue`);
export const setQueueRules = (module: ApptModule, placeId: string, body: QueueRules, key: string) =>
  one<DeskQueue>("PUT", `/v1/${module}/desk/places/${enc(placeId)}/queue`, { body, key });
export const addWalkIn = (module: ApptModule, body: WalkInInput, key: string) => one<DeskToken>("POST", `/v1/${module}/desk/queue/walk-in`, { body, key });
/** `current` is the called token on screen, so two people pressing Next move the queue once. */
export const callNext = (module: ApptModule, body: { staffId: string; current: string | null }, key: string) =>
  one<DeskQueue>("POST", `/v1/${module}/desk/queue/next`, { body, key });
export const pauseQueue = (module: ApptModule, body: { staffId: string; paused: string | null }, key: string) =>
  one<DeskQueue>("PUT", `/v1/${module}/desk/queue/pause`, { body, key });
export const tokenAction = (module: ApptModule, id: string, action: TokenAction, key: string) =>
  one<DeskQueue>("POST", `/v1/${module}/desk/tokens/${enc(id)}`, { body: { action }, key });

// The console.

export const consolePlaces = (module: ApptModule, filters: { status?: PlaceStatus; q?: string }, cursor?: string) =>
  list<ConsolePlace>(`/v1/ruxstar/${module}/places`, { ...filters, cursor });

export const consolePlace = (module: ApptModule, id: string) => one<ConsolePlaceDetail>("GET", `/v1/ruxstar/${module}/places/${enc(id)}`);

/** Refunds every appointment still to come in full; the owner and the customers are told the reason. */
export const takeDownPlace = (module: ApptModule, id: string, reason: string, key: string) =>
  one<{ place: VendorPlace; refunded: number }>("POST", `/v1/ruxstar/${module}/places/${enc(id)}/take-down`, { body: { reason }, key });
