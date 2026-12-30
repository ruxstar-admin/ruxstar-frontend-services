import { signedIn } from "./account";
import { API_URL, ApiError, type ApiErrorBody } from "./client";
import type {
  TrainerPick,
  Checkin,
  CheckinResult,
  ConsoleGym,
  ConsoleGymDetail,
  DeskGym,
  DeskMembership,
  DeskStats,
  FreezeInput,
  GymCard,
  GymDetail,
  GymFilters,
  GymInput,
  GymPatch,
  GymRulesView,
  GymStatus,
  Joined,
  JoinInput,
  MembersView,
  Membership,
  MyMembershipsView,
  Offers,
  OffersInput,
  OfflineMemberInput,
  Pass,
  VendorGym,
} from "./gym-types";
import type { Page } from "./social";

export type * from "./gym-types";

type Query = Record<string, string | number | boolean | undefined>;
interface Call {
  query?: Query;
  body?: unknown;
  /** The raw file, sent as its own content type. */
  file?: Blob;
  key?: string;
}

/** A small typed fetch with the same headers, cookies and errors as `api`, which also sends raw photos. */
async function call<T>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, { query, body, file, key }: Call = {}): Promise<T> {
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

// Finding a gym and joining. These work signed out too, except offers and joining.

export const gymRules = () => one<GymRulesView>("GET", "/v1/gym/rules");

/** With `lat` and `lng` it's one page, nearest first. */
export const listGyms = (filters: GymFilters, cursor?: string) => list<GymCard>("/v1/gym/", { ...filters, cursor });

export const getGym = (id: string) => one<GymDetail>("GET", `/v1/gym/${enc(id)}`);

/** For the server: a live gym, cached for a minute. Null when it isn't there; the page then loads it in the browser. */
export async function fetchPublicGym(id: string): Promise<GymDetail | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  try {
    const res = await fetch(`${API_URL}/v1/gym/${id}`, { headers: { "X-Client": "web" }, next: { revalidate: 60 } });
    if (!res.ok) return null;
    const gym = ((await res.json()) as { data: GymDetail }).data;
    return gym.status === "live" ? gym : null;
  } catch {
    return null;
  }
}

export const joinOffers = (gymId: string, body: OffersInput) => one<Offers>("POST", `/v1/gym/${enc(gymId)}/offers`, { body });

/** Holds the membership for the checkout; a free trial is confirmed at once. Pass the same key when retrying the same click. */
export const joinGym = (gymId: string, body: JoinInput, key: string) => one<Joined>("POST", `/v1/gym/${enc(gymId)}/join`, { body, key });

// Your memberships.

export const myMemberships = (view: MyMembershipsView, cursor?: string) => list<Membership>("/v1/gym/orders", { view, cursor });

export const getMembership = (id: string) => one<Membership>("GET", `/v1/gym/orders/${enc(id)}`);

/** A fresh checkout link while it's still held. */
export const payMembership = (id: string, returnTo: string) => one<{ checkoutUrl: string }>("POST", `/v1/gym/orders/${enc(id)}/pay`, { body: { returnTo } });

export const cancelMembership = (id: string, reason: string | undefined, key: string) =>
  one<Membership>("POST", `/v1/gym/orders/${enc(id)}/cancel`, { body: reason ? { reason } : {}, key });

export const freezeMembership = (id: string, body: FreezeInput, key: string) => one<Membership>("POST", `/v1/gym/orders/${enc(id)}/freeze`, { body, key });

/** Null to have no trainer. The gym is told. */
export const setMyTrainer = (id: string, trainer: TrainerPick | null, key: string) => one<Membership>("POST", `/v1/gym/orders/${enc(id)}/trainer`, { body: { trainer }, key });

/** Ends the running freeze, or calls off one still to come. */
export const unfreezeMembership = (id: string, key: string) => one<Membership>("POST", `/v1/gym/orders/${enc(id)}/unfreeze`, { key });

export const membershipPass = (id: string) => one<Pass>("GET", `/v1/gym/orders/${enc(id)}/pass`);

export const membershipCheckins = (id: string, cursor?: string) => list<Checkin>(`/v1/gym/orders/${enc(id)}/checkins`, { cursor });

// The owner's setup.

export const businessGyms = (businessId: string, cursor?: string) => list<VendorGym>(`/v1/vendor/gym/businesses/${enc(businessId)}/gyms`, { cursor });

export const createGym = (businessId: string, body: GymInput, key: string) => one<VendorGym>("POST", `/v1/vendor/gym/businesses/${enc(businessId)}/gyms`, { body, key });

export const vendorGym = (id: string) => one<VendorGym>("GET", `/v1/vendor/gym/gyms/${enc(id)}`);

export const updateGym = (id: string, body: GymPatch) => one<VendorGym>("PATCH", `/v1/vendor/gym/gyms/${enc(id)}`, { body });

/** Drafts only. */
export const deleteGym = (id: string) => one<{ done: true }>("DELETE", `/v1/vendor/gym/gyms/${enc(id)}`);

/** JPEG, PNG or WebP up to 8 MB. The first photo is the cover. */
export const addGymPhoto = (id: string, file: Blob) => one<VendorGym>("POST", `/v1/vendor/gym/gyms/${enc(id)}/photos`, { file });

export const removeGymPhoto = (id: string, photoId: string) => one<VendorGym>("DELETE", `/v1/vendor/gym/gyms/${enc(id)}/photos/${enc(photoId)}`);

export const publishGym = (id: string, key: string) => one<VendorGym>("POST", `/v1/vendor/gym/gyms/${enc(id)}/publish`, { key });

// The desk: the owner, and team members with the module's permissions.

export const deskGyms = async () => (await list<DeskGym>("/v1/gym/desk/gyms")).items;

/** `expiring` and `upcoming` come in one page. */
export const deskMembers = (gymId: string, view: MembersView, cursor?: string) => list<DeskMembership>(`/v1/gym/desk/gyms/${enc(gymId)}/members`, { view, cursor });

/** Adds someone who joined and paid at the gym. */
export const addOfflineMember = (gymId: string, body: OfflineMemberInput, key: string) => one<DeskMembership>("POST", `/v1/gym/desk/gyms/${enc(gymId)}/members`, { body, key });

export const deskMembership = (id: string) => one<DeskMembership>("GET", `/v1/gym/desk/orders/${enc(id)}`);

/** Refusals come back as a `result`, not an error. */
export const scanPass = (gymId: string, code: string, key: string) => one<CheckinResult>("POST", `/v1/gym/desk/gyms/${enc(gymId)}/checkins`, { body: { code }, key });

export const deskCheckIn = (id: string, key: string) => one<CheckinResult>("POST", `/v1/gym/desk/orders/${enc(id)}/checkin`, { key });

/** Today in India when `date` is left out. */
export const deskCheckins = (gymId: string, date: string | undefined, cursor?: string) => list<Checkin>(`/v1/gym/desk/gyms/${enc(gymId)}/checkins`, { date, cursor });

/** Only before it starts; the member gets everything back, platform fee included. */
export const deskCancel = (id: string, reason: string, key: string) => one<DeskMembership>("POST", `/v1/gym/desk/orders/${enc(id)}/cancel`, { body: { reason }, key });

/** The member is told. */
export const deskSetTrainer = (id: string, trainer: TrainerPick | null, key: string) =>
  one<DeskMembership>("POST", `/v1/gym/desk/orders/${enc(id)}/trainer`, { body: { trainer }, key });

export const deskStats = (gymId: string) => one<DeskStats>("GET", `/v1/gym/desk/gyms/${enc(gymId)}/stats`);

// The console.

export const consoleGyms = (filters: { status?: GymStatus; q?: string }, cursor?: string) => list<ConsoleGym>("/v1/ruxstar/gym/gyms", { ...filters, cursor });

export const consoleGym = (id: string) => one<ConsoleGymDetail>("GET", `/v1/ruxstar/gym/gyms/${enc(id)}`);

/** Refunds every membership not started yet in full; the owner and those members are told the reason. */
export const suspendGym = (id: string, reason: string, key: string) =>
  one<{ gym: VendorGym; refunded: number }>("POST", `/v1/ruxstar/gym/gyms/${enc(id)}/suspend`, { body: { reason }, key });

/** A gym that was published goes back on the listings; one that wasn't is a draft again. `refunded` is always 0. */
export const reinstateGym = (id: string, key: string) =>
  one<{ gym: VendorGym; refunded: number }>("POST", `/v1/ruxstar/gym/gyms/${enc(id)}/reinstate`, { key });
