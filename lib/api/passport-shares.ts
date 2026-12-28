import { signedIn } from "./account";
import { api, unwrap, withActionKey } from "./client";
import { readPrivateFile } from "./private-files";
import type { paths } from "./schema";
import type { Page } from "./social";

// Temporary QR codes and links to chosen Passport items. The link's token is shown once, when it is made.

type Shares = paths["/v1/social/me/passport/shares"];
export type PassportShare = Shares["get"]["responses"][200]["content"]["application/json"]["data"][number];
export type ShareStatus = PassportShare["status"];
export type ShareInput = NonNullable<Shares["post"]["requestBody"]>["content"]["application/json"];
export type CreatedShare = Shares["post"]["responses"][201]["content"]["application/json"]["data"];
export type AccessLog = paths["/v1/social/me/passport/access-logs"]["get"]["responses"][200]["content"]["application/json"]["data"][number];
export type SharedView = paths["/v1/social/passport/share/{token}"]["get"]["responses"][200]["content"]["application/json"]["data"];

export const SHARE_LABEL_MAX = 100;
export const SHARE_ITEMS_MAX = 50;
export const SHARE_DAYS_MAX = 90;

const keyed = (key: string) => ({ headers: { "Idempotency-Key": key } });
const byId = (shareId: string) => ({ params: { path: { shareId } } });
const toPage = <T>(envelope: { data: T[]; meta: { nextCursor?: string | null } }): Page<T> => ({
  items: envelope.data,
  nextCursor: envelope.meta.nextCursor ?? null,
});

export const passportShares = async (cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/social/me/passport/shares", { params: { query: { cursor } } }))));

export const createPassportShare = (body: ShareInput) =>
  withActionKey("passport-share", body, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/me/passport/shares", { body, ...keyed(key) })))).data,
  );

/** The link stops at once, for people who have it open too. Can't be undone. */
export const revokePassportShare = (shareId: string) =>
  withActionKey("passport-share-revoke", shareId, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/me/passport/shares/{shareId}/revoke", { ...byId(shareId), body: {}, ...keyed(key) })))).data,
  );

/** Who opened your links, newest first; one link's with `shareId`. */
export const passportAccess = async (shareId?: string, cursor?: string): Promise<Page<AccessLog>> =>
  shareId
    ? toPage(
        await signedIn(() => unwrap(api.GET("/v1/social/me/passport/shares/{shareId}/logs", { params: { path: { shareId }, query: { cursor } } }))),
      )
    : toPage(await signedIn(() => unwrap(api.GET("/v1/social/me/passport/access-logs", { params: { query: { cursor } } }))));

export const passportShare = async (shareId: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/social/me/passport/shares/{shareId}", byId(shareId))))).data;

/** Works signed out. Every call is logged for the owner, so only the browser of the person looking makes it. */
export const openSharedPassport = async (token: string) => (await unwrap(api.GET("/v1/social/passport/share/{token}", { params: { path: { token } } }))).data;

/** `download` is refused, and logged, on a view-only link. */
export const sharedFile = (token: string, kind: "entries" | "records", id: string, download: boolean) =>
  readPrivateFile(`/v1/social/passport/share/${encodeURIComponent(token)}/${kind}/${encodeURIComponent(id)}/file`, { download });
