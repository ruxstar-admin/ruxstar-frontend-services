import { signedIn } from "./account";
import { API_URL, ApiError, type ApiErrorBody } from "./client";
import type { Community } from "./communities";
import type {
  BankFull,
  BankInput,
  CorrectionInput,
  ConsoleInstitution,
  ConsoleInstitutionFilters,
  ConsoleInstitutionRow,
  ConsoleRep,
  Earnings,
  Institution,
  InstitutionCard,
  InstitutionFilters,
  InstitutionInput,
  InstitutionPatch,
  InstitutionPayout,
  JoinInput,
  MarkPaidInput,
  MyInstitutions,
  MyRep,
  Rep,
  RepInput,
  RepPayout,
  RepProofInput,
  RequestPatch,
  RosterEntry,
  RosterPatch,
  RosterRow,
  RosterStatus,
  RosterUpload,
  StudentAccess,
  RepStatus,
  SharePatch,
  SharesRun,
  Statement,
  StatementMonth,
  StudentLink,
} from "./institution-types";
import type { Page } from "./social";

export type * from "./institution-types";

type Query = Record<string, string | number | boolean | undefined>;
interface Call {
  query?: Query;
  body?: unknown;
  key?: string;
}

/** A small typed fetch with the same headers, cookies and errors as `api`. */
async function call<T>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, { query, body, key }: Call = {}): Promise<T> {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query ?? {})) if (value !== undefined && value !== "") search.set(name, String(value));
  const headers: Record<string, string> = { "X-Client": "web" };
  if (key) headers["Idempotency-Key"] = key;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const qs = search.toString();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}${qs ? `?${qs}` : ""}`, {
      method,
      credentials: "include",
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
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

export type StudentStatusFilter = "active" | "ended" | "all";
export const STUDENT_QUERY_MAX = 60;
const at = (id: string) => `/v1/social/institutions/${enc(id)}`;
const consoleAt = (id: string) => `/v1/ruxstar/institutions/${enc(id)}`;

// Finding an institution. These work signed out too.

/** Verified institutions, newest first. */
export const listInstitutions = (filters: InstitutionFilters, cursor?: string) => list<InstitutionCard>("/v1/social/institutions", { ...filters, cursor });

/** One waiting, turned down or on hold is there for its own representatives only. */
export const getInstitution = (id: string) => one<Institution>("GET", at(id));

/** For the server: a verified institution, cached for a minute. Null when it isn't public; the page then loads it in the browser. */
export async function fetchPublicInstitution(id: string): Promise<Institution | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  try {
    const res = await fetch(`${API_URL}${at(id)}`, { headers: { "X-Client": "web" }, next: { revalidate: 60 } });
    if (!res.ok) return null;
    return ((await res.json()) as { data: Institution }).data;
  } catch {
    return null;
  }
}

export const institutionClubs = (id: string, cursor?: string) => list<Community>(`${at(id)}/clubs`, { cursor });

// Yours.

export const myInstitutions = () => one<MyInstitutions>("GET", "/v1/social/institutions/me");

/** You become its first representative once Ruxstar checks you. Up to 3 waiting at once. */
export const registerInstitution = (body: InstitutionInput, key: string) => one<Institution>("POST", "/v1/social/institutions", { body, key });

/** Verified representatives, or the person who asked while it waits. Changing one turned down sends it back to Ruxstar. */
export const updateInstitution = (id: string, body: InstitutionPatch, key: string) => one<Institution>("PATCH", at(id), { body, key });

/** Linked to one institution at a time: being approved here ends any other link. */
export const joinInstitution = (id: string, body: JoinInput, key: string) => one<StudentLink>("POST", `${at(id)}/join`, { body, key });

/** Ends your link, or takes back your request. */
export const leaveInstitution = (id: string, key: string) => one<{ done: true }>("POST", `${at(id)}/leave`, { key });

/** Your own request, waiting or sent back for a correction; it goes to the representatives again. */
export const resendRequest = (id: string, requestId: string, body: RequestPatch, key: string) =>
  one<StudentLink>("PATCH", `${at(id)}/requests/${enc(requestId)}`, { body, key });

// Its verified representatives.

export const startClub = (id: string, body: { name: string; about?: string }, key: string) => one<Community>("POST", `${at(id)}/clubs`, { body, key });

export const institutionReps = async (id: string) => (await list<Rep>(`${at(id)}/representatives`)).items;

/** Ruxstar checks them before they can act. */
export const addRep = (id: string, body: RepInput, key: string) => one<Rep>("POST", `${at(id)}/representatives`, { body, key });

/** Whatever Ruxstar decided, with why it turned you down or took your access away. NOT_FOUND if you aren't one. */
export const myRep = (id: string) => one<MyRep>("GET", `${at(id)}/representatives/me`);

/** Your own proof while Ruxstar hasn't verified you; after a rejection it asks Ruxstar again. */
export const sendMyProof = (id: string, body: RepProofInput, key: string) => one<Rep>("PUT", `${at(id)}/representatives/me`, { body, key });

/** Waiting ones and those sent back for a correction. `q` finds them by part of their name, username or roll number. */
export const joinRequests = (id: string, cursor?: string, q?: string) => list<StudentLink>(`${at(id)}/requests`, { cursor, q, status: "all" });

/** Linked students by default; `ended` former ones, `all` both. `q` finds them by part of their name, username or roll number. */
export const institutionStudents = (id: string, cursor?: string, filters: { q?: string; status?: StudentStatusFilter } = {}) =>
  list<StudentLink>(`${at(id)}/students`, { cursor, ...filters });

/** Ends their link anywhere else in the same step. Without a date, a matching roster row's course end is used. */
export const approveRequest = (id: string, requestId: string, courseEndDate: string | undefined, key: string) =>
  one<StudentLink>("POST", `${at(id)}/requests/${enc(requestId)}/approve`, { body: courseEndDate ? { courseEndDate } : {}, key });

export const askCorrection = (id: string, requestId: string, body: CorrectionInput, key: string) =>
  one<StudentLink>("POST", `${at(id)}/requests/${enc(requestId)}/request-correction`, { body, key });

export const rejectRequest = (id: string, requestId: string, reason: string | undefined, key: string) =>
  one<StudentLink>("POST", `${at(id)}/requests/${enc(requestId)}/reject`, { body: reason ? { reason } : {}, key });

/** They leave its clubs too. */
export const removeStudent = (id: string, userId: string, key: string) => one<{ done: true }>("DELETE", `${at(id)}/students/${enc(userId)}`, { key });

/** Only what they agreed to share, checked on every read. Refused once their access ended. */
export const studentAccess = (id: string, userId: string) => one<StudentAccess>("GET", `${at(id)}/students/${enc(userId)}`);

/** Only later than the date it has. */
export const setCourseEnd = (id: string, userId: string, body: { courseEndDate: string; reason: string }, key: string) =>
  one<StudentLink>("PATCH", `${at(id)}/students/${enc(userId)}/course-end`, { body, key });

/** Ends their link now, as alumni. */
export const markGraduated = (id: string, userId: string, key: string) => one<StudentLink>("POST", `${at(id)}/students/${enc(userId)}/graduate`, { key });

// The private roster requests are checked against. Only its verified representatives see it.

export const ROSTER_ROWS_MAX = 500;
export const roster = (id: string, filters: { q?: string; status?: RosterStatus }, cursor?: string) => list<RosterEntry>(`${at(id)}/roster`, { ...filters, cursor });

/** A row with the same roll number, course and batch is updated rather than added again. */
export const uploadRoster = (id: string, rows: RosterRow[], key: string) => one<RosterUpload>("POST", `${at(id)}/roster`, { body: { rows }, key });

export const editRosterEntry = (id: string, entryId: string, body: RosterPatch, key: string) =>
  one<RosterEntry>("PATCH", `${at(id)}/roster/${enc(entryId)}`, { body, key });

export const deleteRosterEntry = (id: string, entryId: string, key: string) => one<{ done: true }>("DELETE", `${at(id)}/roster/${enc(entryId)}`, { key });

export const institutionEarnings = (id: string) => one<Earnings>("GET", `${at(id)}/earnings`);

/** Replaces the one set before; only the last 4 digits are shown again. */
export const setInstitutionBank = (id: string, body: BankInput, key: string) => one<Earnings>("PUT", `${at(id)}/bank`, { body, key });

export const institutionStatements = async (id: string) => (await list<StatementMonth>(`${at(id)}/statements`)).items;

export const institutionStatement = (id: string, month: string) => one<Statement>("GET", `${at(id)}/statements/${enc(month)}`);

/** What Ruxstar has paid into the institution's bank account, newest first. */
export const repPayouts = (id: string, cursor?: string) => list<RepPayout>(`${at(id)}/payouts`, { cursor });

// The console.

/** The verification queue when `status` is left out. */
export const consoleInstitutions = (filters: ConsoleInstitutionFilters, cursor?: string) => list<ConsoleInstitutionRow>("/v1/ruxstar/institutions", { ...filters, cursor });

export const consoleInstitution = (id: string) => one<ConsoleInstitution>("GET", consoleAt(id));

export const verifyInstitution = (id: string, key: string) => one<ConsoleInstitution>("POST", `${consoleAt(id)}/verify`, { key });

export const rejectInstitution = (id: string, reason: string, key: string) => one<ConsoleInstitution>("POST", `${consoleAt(id)}/reject`, { body: { reason }, key });

export const suspendInstitution = (id: string, reason: string, key: string) => one<ConsoleInstitution>("POST", `${consoleAt(id)}/suspend`, { body: { reason }, key });

export const restoreInstitution = (id: string, key: string) => one<ConsoleInstitution>("POST", `${consoleAt(id)}/restore`, { key });

/** Applies to shares booked from now on. */
export const setInstitutionShare = (id: string, body: SharePatch, key: string) => one<ConsoleInstitution>("PATCH", `${consoleAt(id)}/share`, { body, key });

/** Every look is audited. Needs payouts.manage. */
export const consoleInstitutionBank = (id: string) => one<BankFull>("GET", `${consoleAt(id)}/bank`);

export const consoleStatements = async (id: string) => (await list<StatementMonth>(`${consoleAt(id)}/statements`)).items;

/** With the students who bought. */
export const consoleStatement = (id: string, month: string) => one<Statement>("GET", `${consoleAt(id)}/statements/${enc(month)}`);

export const institutionPayouts = (id: string, cursor?: string) => list<InstitutionPayout>(`${consoleAt(id)}/payouts`, { cursor });

/** After Ruxstar sends the bank transfer itself. Needs payouts.manage. */
export const markInstitutionPaid = (id: string, body: MarkPaidInput, key: string) => one<InstitutionPayout>("POST", `${consoleAt(id)}/payouts`, { body, key });

/** Books shares since the last run, clawbacks after refunds, and closes past months. Safe to repeat. */
export const runInstitutionShares = (key: string) => one<SharesRun>("POST", "/v1/ruxstar/institutions/shares/run", { key });

/** The verification queue when `status` is left out. */
export const consoleReps = (status: RepStatus, cursor?: string) => list<ConsoleRep>("/v1/ruxstar/institution-reps", { status, cursor });

export const verifyRep = (id: string, key: string) => one<ConsoleRep>("POST", `/v1/ruxstar/institution-reps/${enc(id)}/verify`, { key });

export const rejectRep = (id: string, reason: string, key: string) => one<ConsoleRep>("POST", `/v1/ruxstar/institution-reps/${enc(id)}/reject`, { body: { reason }, key });

export const revokeRep = (id: string, reason: string, key: string) => one<ConsoleRep>("POST", `/v1/ruxstar/institution-reps/${enc(id)}/revoke`, { body: { reason }, key });
