import { signedIn } from "./account";
import { api, API_URL, ApiError, unwrap, withActionKey, type ApiErrorBody } from "./client";
import type { paths } from "./schema";

// Student Passport: your own entries and the certificates institutions issued you. Private until you share it.

export type Passport = paths["/v1/social/me/passport"]["get"]["responses"][200]["content"]["application/json"]["data"];
export type PassportSection = keyof Passport["sections"];
export type PassportEntry = Passport["sections"]["education"][number];
export type PassportRecord = Passport["verifiedRecords"][number];
export type PassportTimelineItem = Passport["timeline"][number];
export type PassportVisibility = Passport["privacy"]["visibility"];
export type PublicPassport = paths["/v1/social/users/{ref}/passport"]["get"]["responses"][200]["content"]["application/json"]["data"];
export type PublicPassportEntry = PublicPassport["entries"][number];
export type PassportEntryInput = NonNullable<paths["/v1/social/me/passport/entries"]["post"]["requestBody"]>["content"]["application/json"];
export type PassportEntryPatch = NonNullable<paths["/v1/social/me/passport/entries/{id}"]["patch"]["requestBody"]>["content"]["application/json"];
export type PassportFile = paths["/v1/social/me/passport/files"]["post"]["responses"][201]["content"]["application/json"]["data"];

const byId = (id: string) => ({ params: { path: { id } } });
const keyed = (key: string) => ({ headers: { "Idempotency-Key": key } });

/** Everything in your Passport: privacy, the six sections, verified records and My Journey, newest first. */
export const myPassport = async () => (await signedIn(() => unwrap(api.GET("/v1/social/me/passport")))).data;

/** What someone shares, signed in or not. No entries while their Passport is private. */
export const publicPassport = async (ref: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/social/users/{ref}/passport", { params: { path: { ref } } })))).data;

export const addPassportEntry = (body: PassportEntryInput) =>
  withActionKey("passport-add", body, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/me/passport/entries", { body, ...keyed(key) })))).data,
  );

export const editPassportEntry = (id: string, body: PassportEntryPatch) =>
  withActionKey("passport-edit", { id, body }, async (key) =>
    (await signedIn(() => unwrap(api.PATCH("/v1/social/me/passport/entries/{id}", { ...byId(id), body, ...keyed(key) })))).data,
  );

/** Its file goes too. */
export const deletePassportEntry = (id: string) => signedIn(() => unwrap(api.DELETE("/v1/social/me/passport/entries/{id}", byId(id))));

export const setPassportPrivacy = async (visibility: PassportVisibility) =>
  (await signedIn(() => unwrap(api.PATCH("/v1/social/me/passport/privacy", { body: { visibility } })))).data;

async function failure(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as { error?: ApiErrorBody } | null;
  if (body?.error) return new ApiError(response.status, body.error.code, body.error.message, body.error.details);
  return new ApiError(response.status, "INTERNAL", "Something went wrong on our side.");
}

/** The spec has no body for this route (it is the raw file), so it skips the typed client. */
async function postFile(file: File, key: string): Promise<PassportFile> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/v1/social/me/passport/files`, {
      method: "POST",
      credentials: "include",
      headers: {
        "X-Client": "web",
        "Content-Type": file.type,
        // The API keeps these characters as they are; headers can't carry others.
        "X-File-Name": file.name.replace(/[^\w.\- ()]/g, "_"),
        "Idempotency-Key": key,
      },
      body: file,
    });
  } catch {
    throw new ApiError(0, "NETWORK", "The upload stopped. Check your connection and try again.");
  }
  if (!response.ok) throw await failure(response);
  return ((await response.json()) as { data: PassportFile }).data;
}

/** Private: only you can open it. Attach it to an entry with its id. */
export const uploadPassportFile = (file: File, key: string) => signedIn(() => postFile(file, key));

/** The answer is the file itself, served only to its owner. */
async function readFile(entryId: string): Promise<Blob> {
  try {
    const response = await fetch(`${API_URL}/v1/social/me/passport/entries/${encodeURIComponent(entryId)}/file?download=1`, {
      credentials: "include",
      headers: { "X-Client": "web" },
    });
    if (!response.ok) throw await failure(response);
    return await response.blob();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(0, "NETWORK", "The download stopped. Check your connection and try again.");
  }
}

export const passportEntryFile = (entryId: string) => signedIn(() => readFile(entryId));
