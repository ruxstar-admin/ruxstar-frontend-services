import { signedIn } from "./account";
import { api, unwrap, withActionKey } from "./client";
import type { ConsentScope } from "./institutions";
import { readPrivateFile, sendPrivateFile } from "./private-files";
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

/** Private: only you can open it. Attach it to an entry with its id. */
export const uploadPassportFile = (file: File, key: string) => signedIn(() => sendPrivateFile<PassportFile>("/v1/social/me/passport/files", file, key));

/** The answer is the file itself, served only to its owner. */
export const passportEntryFile = (entryId: string) =>
  signedIn(() => readPrivateFile(`/v1/social/me/passport/entries/${encodeURIComponent(entryId)}/file`, { download: true }));

/** One record an institution issued you, revoked ones too. */
export const passportRecord = async (id: string) => (await signedIn(() => unwrap(api.GET("/v1/social/me/passport/records/{id}", byId(id))))).data;

/** The record's private PDF. */
export const passportRecordFile = (id: string) => signedIn(() => readPrivateFile(`/v1/social/me/passport/records/${encodeURIComponent(id)}/file`));

// Manage Institution Access: your college, what it may see, and leaving it.

export type MyColleges = paths["/v1/social/me/passport/institutions"]["get"]["responses"][200]["content"]["application/json"]["data"];
export type CollegeLink = NonNullable<MyColleges["current"]>;

export const myColleges = async () => (await signedIn(() => unwrap(api.GET("/v1/social/me/passport/institutions")))).data;

/** The college stops seeing what you agreed to. You stay its student. */
export const withdrawCollegeAccess = (id: string) =>
  withActionKey("college-withdraw", id, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/me/passport/institutions/{id}/withdraw-consent", { ...byId(id), body: {}, ...keyed(key) })))).data,
  );

/** Gives access again, or changes it, on the current link; it replaces the earlier choice at once. */
export const setCollegeConsent = (id: string, consent: { consentScope: ConsentScope[]; consentExpiresAt: string | null }) =>
  withActionKey("college-consent", { id, ...consent }, async (key) =>
    (await signedIn(() => unwrap(api.PUT("/v1/social/me/passport/institutions/{id}/consent", { ...byId(id), body: consent, ...keyed(key) })))).data,
  );

/** Ends the link now, without asking the college. Doing it again changes nothing. */
export const exitCollege = (id: string, graduated: boolean) =>
  withActionKey("college-exit", { id, graduated }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/me/passport/institutions/{id}/exit", { ...byId(id), body: { graduated }, ...keyed(key) })))).data,
  );
