import type { TagTone } from "@/components/ui";
import { signedIn } from "./account";
import { api, unwrap, withActionKey } from "./client";
import type { paths } from "./schema";
import type { Page } from "./social";

/** The success body of a route, whether it answers 200 or 201. */
type Ok<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends {
  responses: { 200: { content: { "application/json": infer B } } };
}
  ? B
  : paths[P][M] extends { responses: { 201: { content: { "application/json": infer B } } } }
    ? B
    : never;

const toPage = <T>(envelope: { data: T[]; meta: { nextCursor?: string | null } }): Page<T> => ({
  items: envelope.data,
  nextCursor: envelope.meta.nextCursor ?? null,
});
const keyed = (key: string) => ({ headers: { "Idempotency-Key": key } });
const inst = (id: string) => ({ params: { path: { id } } });

// Campus ambassadors: a college's linked students apply for a position, its representatives back them, Ruxstar decides.

export type AmbassadorApplication = Ok<"/v1/social/institutions/{id}/ambassadors/apply", "post">["data"];
export type AmbassadorPosition = AmbassadorApplication["position"];
export type AmbassadorStatus = AmbassadorApplication["status"];
export type ConsoleAmbassador = Ok<"/v1/ruxstar/ambassadors", "get">["data"][number];

export const PITCH_MIN = 20;
export const PITCH_MAX = 600;

/** In the order the college shows them. */
export const POSITIONS: { value: AmbassadorPosition; label: string; line: string }[] = [
  { value: "campus_lead", label: "Campus lead", line: "The face of Ruxstar on campus." },
  { value: "community_lead", label: "Community lead", line: "Grows the college community and its clubs." },
  { value: "content_creator", label: "Content creator", line: "Posts in the college community: photos, reels and news." },
  { value: "business_lead", label: "Business lead", line: "Brings nearby shops and places onto Ruxstar." },
  { value: "event_lead", label: "Event lead", line: "Runs the college community's events." },
];
export const POSITION_LABEL = Object.fromEntries(POSITIONS.map((p) => [p.value, p.label])) as Record<AmbassadorPosition, string>;

export const AMBASSADOR_STATUS: Record<AmbassadorStatus, { label: string; tone: TagTone }> = {
  applied: { label: "Waiting for Ruxstar", tone: "warning" },
  approved: { label: "Ambassador", tone: "success" },
  rejected: { label: "Turned down", tone: "danger" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
  removed: { label: "Removed", tone: "danger" },
  ended: { label: "Ended", tone: "neutral" },
};

/** A verified college's ambassadors, in position order. */
export const collegeAmbassadors = async (institutionId: string) =>
  (await unwrap(api.GET("/v1/social/institutions/{id}/ambassadors", inst(institutionId)))).data;

/** Your applications at this college, newest first. */
export const myAmbassadorApplications = async (institutionId: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/social/institutions/{id}/ambassadors/me", inst(institutionId))))).data;

/** Its linked students only: one open application at a time, for a position no one holds. */
export const applyAmbassador = (institutionId: string, body: { position: AmbassadorPosition; pitch: string }) =>
  withActionKey("ambassador-apply", { institutionId, body }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/institutions/{id}/ambassadors/apply", { ...inst(institutionId), body, ...keyed(key) })))).data,
  );

/** Takes back your open application. */
export const withdrawAmbassador = (institutionId: string) =>
  withActionKey("ambassador-withdraw", institutionId, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/institutions/{id}/ambassadors/withdraw", { ...inst(institutionId), ...keyed(key) })))).data,
  );

/** Verified representatives only: open applications unless `status` says otherwise. */
export const ambassadorApplications = async (institutionId: string, status: AmbassadorStatus | null, cursor?: string) =>
  toPage(
    await signedIn(() =>
      unwrap(
        api.GET("/v1/social/institutions/{id}/ambassador-applications", {
          params: { path: { id: institutionId }, query: { ...(status ? { status } : {}), cursor } },
        }),
      ),
    ),
  );

/** Backs an open application for Ruxstar to see. Verified representatives only. */
export const endorseAmbassador = (institutionId: string, applicationId: string) =>
  withActionKey("ambassador-endorse", { institutionId, applicationId }, async (key) =>
    (
      await signedIn(() =>
        unwrap(
          api.POST("/v1/social/institutions/{id}/ambassador-applications/{applicationId}/endorse", {
            params: { path: { id: institutionId, applicationId } },
            ...keyed(key),
          }),
        ),
      )
    ).data,
  );

/** The console: open applications by default. */
export const consoleAmbassadors = async (filters: { status?: AmbassadorStatus; institutionId?: string }, cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/ambassadors", { params: { query: { ...filters, cursor } } }))));

export const approveAmbassador = (id: string) =>
  withActionKey("console-ambassador-approve", id, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/ruxstar/ambassadors/{id}/approve", { ...inst(id), ...keyed(key) })))).data,
  );

/** Turning an application down, or removing someone from their position, with the reason they see. */
export const decideAmbassador = (id: string, action: "reject" | "remove", reason: string) =>
  withActionKey(`console-ambassador-${action}`, { id, reason }, async (key) =>
    (
      await signedIn(() =>
        unwrap(
          action === "reject"
            ? api.POST("/v1/ruxstar/ambassadors/{id}/reject", { ...inst(id), body: { reason }, ...keyed(key) })
            : api.POST("/v1/ruxstar/ambassadors/{id}/remove", { ...inst(id), body: { reason }, ...keyed(key) }),
        ),
      )
    ).data,
  );
