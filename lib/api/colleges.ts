import type { TagTone } from "@/components/ui";
import { signedIn } from "./account";
import { api, unwrap, withActionKey } from "./client";
import { readPrivateFile, sendPrivateFile } from "./private-files";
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

// Campus ambassadors: a college's linked students apply for a position, or its representatives pick them, for a term.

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
  applied: { label: "Waiting for the college", tone: "warning" },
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

/** Backs an open application for the other representatives to see. Verified representatives only. */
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

const application = (institutionId: string, applicationId: string) => ({ params: { path: { id: institutionId, applicationId } } });

/** Approves an application until the last day of the term (YYYY-MM-DD). Verified representatives only, as are the next three. */
export const approveAmbassador = (institutionId: string, applicationId: string, until: string) =>
  withActionKey("ambassador-approve", { applicationId, until }, async (key) =>
    (
      await signedIn(() =>
        unwrap(
          api.POST("/v1/social/institutions/{id}/ambassador-applications/{applicationId}/approve", { ...application(institutionId, applicationId), body: { until }, ...keyed(key) }),
        ),
      )
    ).data,
  );

/** Turns an application down, or removes an ambassador, with the reason they see. */
export const endAmbassador = (institutionId: string, applicationId: string, action: "reject" | "remove", reason: string) =>
  withActionKey(`ambassador-${action}`, { applicationId, reason }, async (key) => {
    const init = { ...application(institutionId, applicationId), body: { reason }, ...keyed(key) };
    return (
      await signedIn(() =>
        unwrap(
          action === "reject"
            ? api.POST("/v1/social/institutions/{id}/ambassador-applications/{applicationId}/reject", init)
            : api.POST("/v1/social/institutions/{id}/ambassador-applications/{applicationId}/remove", init),
        ),
      )
    ).data;
  });

export const setAmbassadorTerm = async (institutionId: string, applicationId: string, until: string) =>
  (
    await signedIn(() =>
      unwrap(api.PUT("/v1/social/institutions/{id}/ambassador-applications/{applicationId}/term", { ...application(institutionId, applicationId), body: { until } })),
    )
  ).data;

/** Picks a linked student without an application. */
export const pickAmbassador = (institutionId: string, body: { userId: string; position: AmbassadorPosition; until: string; replaces?: string }) =>
  withActionKey("ambassador-pick", { institutionId, body }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/institutions/{id}/ambassadors", { ...inst(institutionId), body, ...keyed(key) })))).data,
  );

/** The console: open applications by default. */
export const consoleAmbassadors = async (filters: { status?: AmbassadorStatus; institutionId?: string }, cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/ambassadors", { params: { query: { ...filters, cursor } } }))));

/** Ruxstar can remove someone from their position, with the reason they see. The college decides applications. */
export const consoleRemoveAmbassador = (id: string, reason: string) =>
  withActionKey("console-ambassador-remove", { id, reason }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/ruxstar/ambassadors/{id}/remove", { ...inst(id), body: { reason }, ...keyed(key) })))).data,
  );

// Welcome kits: Ruxstar prepares one when it verifies a college, its representatives approve it, which posts its announcement.

export type WelcomeKit = Ok<"/v1/ruxstar/institutions/{id}/welcome-kit", "get">["data"];
export type WelcomeKitStatus = WelcomeKit["status"];
export const WELCOME_TEXT_MIN = 20;
export const WELCOME_TEXT_MAX = 500;
export const CHANGES_NOTE_MAX = 500;
export const REEL_URL_MAX = 300;

export const KIT_STATUS: Record<WelcomeKitStatus, { label: string; tone: TagTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  ready: { label: "With its representatives", tone: "warning" },
  changes: { label: "Changes asked", tone: "danger" },
  approved: { label: "Approved and posted", tone: "success" },
};

export const consoleWelcomeKit = async (institutionId: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/ruxstar/institutions/{id}/welcome-kit", inst(institutionId))))).data;

export const setWelcomeAnnouncement = (institutionId: string, announcement: string) =>
  withActionKey("welcome-kit-text", { institutionId, announcement }, async (key) =>
    (await signedIn(() => unwrap(api.PUT("/v1/ruxstar/institutions/{id}/welcome-kit", { ...inst(institutionId), body: { announcement }, ...keyed(key) })))).data,
  );

/** A photo uploaded with `uploadPhoto`; null takes the poster off. */
export const setWelcomePoster = (institutionId: string, photoId: string | null) =>
  withActionKey("welcome-kit-poster", { institutionId, photoId }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/ruxstar/institutions/{id}/welcome-kit/poster", { ...inst(institutionId), body: { photoId }, ...keyed(key) })))).data,
  );

/** An https link to the reel, like Instagram or YouTube; null takes it off. */
export const setWelcomeReel = (institutionId: string, url: string | null) =>
  withActionKey("welcome-kit-reel", { institutionId, url }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/ruxstar/institutions/{id}/welcome-kit/reel", { ...inst(institutionId), body: { url }, ...keyed(key) })))).data,
  );

/** To its verified representatives, as a draft or after they asked for changes. */
export const sendWelcomeKit = (institutionId: string) =>
  withActionKey("welcome-kit-send", institutionId, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/ruxstar/institutions/{id}/welcome-kit/send", { ...inst(institutionId), ...keyed(key) })))).data,
  );

/** Verified representatives only; NOT_FOUND until Ruxstar sends it. */
export const collegeWelcomeKit = async (institutionId: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/social/institutions/{id}/welcome-kit", inst(institutionId))))).data;

/** Posts its announcement in the college community. */
export const approveWelcomeKit = (institutionId: string) =>
  withActionKey("welcome-kit-approve", institutionId, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/institutions/{id}/welcome-kit/approve", { ...inst(institutionId), ...keyed(key) })))).data,
  );

export const askWelcomeChanges = (institutionId: string, note: string) =>
  withActionKey("welcome-kit-changes", { institutionId, note }, async (key) =>
    (
      await signedIn(() =>
        unwrap(api.POST("/v1/social/institutions/{id}/welcome-kit/request-changes", { ...inst(institutionId), body: { note }, ...keyed(key) })),
      )
    ).data,
  );
// Certificates: a college's representatives issue them from its issuers; students choose which show on their profile; anyone can check one.

export type CertificateIssuer = Ok<"/v1/social/institutions/{id}/certificate-issuers", "get">["data"][number];
export type RepCertificate = Ok<"/v1/social/institutions/{id}/certificates", "get">["data"][number];
export type MyCertificate = Ok<"/v1/social/me/certificates", "get">["data"][number];
export type CertificateCheck = Ok<"/v1/social/certificates/verify/{credentialId}", "get">["data"];
export type CertificateStatus = RepCertificate["status"];
export type IssueInput = NonNullable<paths["/v1/social/institutions/{id}/certificates"]["post"]["requestBody"]>["content"]["application/json"];

export const ISSUER_NAME_MIN = 2;
export const ISSUER_NAME_MAX = 80;
export const CERT_TITLE_MIN = 3;
export const CERT_TITLE_MAX = 120;
export const CERT_DESCRIPTION_MAX = 1000;
export const REVOKE_REASON_MIN = 5;
export const REVOKE_REASON_MAX = 300;
export const CREDENTIAL_ID = /^[A-Za-z0-9-]{6,24}$/;

export const certificateIssuers = async (institutionId: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/social/institutions/{id}/certificate-issuers", inst(institutionId))))).data;

export const addIssuer = (institutionId: string, body: { name: string; logoId?: string }) =>
  withActionKey("issuer-add", { institutionId, ...body }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/institutions/{id}/certificate-issuers", { ...inst(institutionId), body, ...keyed(key) })))).data,
  );

/** Certificates already issued keep the name they were issued under. */
export const editIssuer = (institutionId: string, issuerId: string, body: { name?: string; logoId?: string | null }) =>
  withActionKey("issuer-edit", { institutionId, issuerId, ...body }, async (key) =>
    (
      await signedIn(() =>
        unwrap(
          api.PATCH("/v1/social/institutions/{id}/certificate-issuers/{issuerId}", {
            params: { path: { id: institutionId, issuerId } },
            body,
            ...keyed(key),
          }),
        ),
      )
    ).data,
  );

export const issuedCertificates = async (institutionId: string, filters: { userId?: string; kind?: RecordKind; status?: CertificateStatus }, cursor?: string) =>
  toPage(
    await signedIn(() =>
      unwrap(api.GET("/v1/social/institutions/{id}/certificates", { params: { path: { id: institutionId }, query: { ...filters, cursor } } })),
    ),
  );

/** The student is told; it stays off their profile until they show it. */
export const issueCertificate = (institutionId: string, body: IssueInput) =>
  withActionKey("certificate-issue", { institutionId, ...body }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/institutions/{id}/certificates", { ...inst(institutionId), body, ...keyed(key) })))).data,
  );

// The records beyond a plain certificate: marksheets, achievements and academic reviews, with private PDFs.

export type RecordKind = RepCertificate["kind"];
export type RecordMarks = NonNullable<RepCertificate["marks"]>;
export type RecordVersion = RepCertificate["versions"][number];
export type RecordPdf = NonNullable<RepCertificate["pdf"]>;
export type CorrectInput = NonNullable<
  paths["/v1/social/institutions/{id}/certificates/{certificateId}"]["patch"]["requestBody"]
>["content"]["application/json"];
export type RecordPreview = Ok<"/v1/social/institutions/{id}/certificates/preview", "post">["data"];
export type BulkInput = NonNullable<paths["/v1/social/institutions/{id}/certificates/bulk"]["post"]["requestBody"]>["content"]["application/json"];
export type BulkRow = BulkInput["rows"][number];
export type BulkPreview = Ok<"/v1/social/institutions/{id}/certificates/bulk-preview", "post">["data"];
export type BulkResult = Ok<"/v1/social/institutions/{id}/certificates/bulk", "post">["data"];

export const RECORD_PERIOD_MAX = 80;
export const RECORD_COURSE_MAX = 120;
export const RECORD_NOTE_MAX = 2000;
export const RECORD_SUBJECTS_MAX = 30;
export const BULK_ROWS_MAX = 200;
export const RECORD_PDF_MAX_BYTES = 15 * 1024 * 1024;

/** Private: only the student and the college's representatives can open it. */
export const uploadRecordPdf = (institutionId: string, file: File, key: string) =>
  signedIn(() =>
    sendPrivateFile<RecordPdf & { id: string }>(`/v1/social/institutions/${encodeURIComponent(institutionId)}/certificates/files`, file, key),
  );

export const recordPdf = (institutionId: string, certificateId: string) =>
  signedIn(() => readPrivateFile(`/v1/social/institutions/${encodeURIComponent(institutionId)}/certificates/${encodeURIComponent(certificateId)}/file`));

/** What the student will get, checked but not issued. */
export const previewRecord = async (institutionId: string, body: IssueInput) =>
  (await signedIn(() => unwrap(api.POST("/v1/social/institutions/{id}/certificates/preview", { ...inst(institutionId), body })))).data;

export const previewBulk = async (institutionId: string, body: BulkInput) =>
  (await signedIn(() => unwrap(api.POST("/v1/social/institutions/{id}/certificates/bulk-preview", { ...inst(institutionId), body })))).data;

/** Skips rows with problems and records already issued, so sending the same list again adds nothing. */
export const issueBulk = (institutionId: string, body: BulkInput) =>
  withActionKey("records-bulk", { institutionId, ...body }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/institutions/{id}/certificates/bulk", { ...inst(institutionId), body, ...keyed(key) })))).data,
  );

/** Kept as a new version with its reason; the student is told. */
export const correctRecord = (institutionId: string, certificateId: string, body: CorrectInput) =>
  withActionKey("record-correct", { institutionId, certificateId, ...body }, async (key) =>
    (
      await signedIn(() =>
        unwrap(
          api.PATCH("/v1/social/institutions/{id}/certificates/{certificateId}", {
            params: { path: { id: institutionId, certificateId } },
            body,
            ...keyed(key),
          }),
        ),
      )
    ).data,
  );

/** Can't be undone. */
export const revokeCertificate = (institutionId: string, certificateId: string, reason: string) =>
  withActionKey("certificate-revoke", { institutionId, certificateId, reason }, async (key) =>
    (
      await signedIn(() =>
        unwrap(
          api.POST("/v1/social/institutions/{id}/certificates/{certificateId}/revoke", {
            params: { path: { id: institutionId, certificateId } },
            body: { reason },
            ...keyed(key),
          }),
        ),
      )
    ).data,
  );

/** Revoked ones are left out. */
export const myCertificates = async (cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/social/me/certificates", { params: { query: { cursor } } }))));

export const showCertificate = async (id: string, shown: boolean) =>
  (await signedIn(() => unwrap(api.PATCH("/v1/social/me/certificates/{id}", { params: { path: { id } }, body: { shown } })))).data;
// Share rules: Ruxstar's share of its commission for every institution, by module, business or place. Each change is a new version.

export type ShareRule = Ok<"/v1/ruxstar/institution-share-rules", "get">["data"][number];
export type ShareRuleDetail = Ok<"/v1/ruxstar/institution-share-rules/{id}", "get">["data"];
export type RuleScope = ShareRule["scope"];
export type RuleInput = NonNullable<paths["/v1/ruxstar/institution-share-rules"]["post"]["requestBody"]>["content"]["application/json"];
export type RulePatch = NonNullable<paths["/v1/ruxstar/institution-share-rules/{id}"]["patch"]["requestBody"]>["content"]["application/json"];

export const RULE_NOTE_MAX = 200;
export const RULE_VALUE_MAX = 80;

/** Most specific first: the first active rule that matches a purchase sets the share. */
export const SCOPES: { value: RuleScope; label: string; line: string }[] = [
  { value: "business", label: "Business", line: "One business, by its id." },
  { value: "pincode", label: "Pincode", line: "Businesses with this 6-digit pincode." },
  { value: "city", label: "City", line: "Businesses in this city." },
  { value: "state", label: "State", line: "Businesses in this state." },
  { value: "module", label: "Module", line: "Every business in a module." },
];
export const SCOPE_LABEL = Object.fromEntries(SCOPES.map((s) => [s.value, s.label])) as Record<RuleScope, string>;

/** Event tickets earn no share, so there is no rule for them. */
export const RULE_MODULES = ["pod", "coaching", "stays", "turf", "shop", "gigs", "salon", "clinic", "halls", "gym", "grocery"] as const;

const rule = (id: string) => ({ params: { path: { id } } });

export const shareRules = async (filters: { scope?: RuleScope; removed?: boolean }, cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/institution-share-rules", { params: { query: { ...filters, cursor } } }))));

export const shareRule = async (id: string) => (await signedIn(() => unwrap(api.GET("/v1/ruxstar/institution-share-rules/{id}", rule(id))))).data;

/** One rule per scope and value. */
export const addShareRule = (body: RuleInput) =>
  withActionKey("share-rule-add", body, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/ruxstar/institution-share-rules", { body, ...keyed(key) })))).data,
  );

/** A new version of the rule; shares already made keep the version that set them. */
export const changeShareRule = (id: string, body: RulePatch) =>
  withActionKey("share-rule-change", { id, ...body }, async (key) =>
    (await signedIn(() => unwrap(api.PATCH("/v1/ruxstar/institution-share-rules/{id}", { ...rule(id), body, ...keyed(key) })))).data,
  );

export const removeShareRule = (id: string) =>
  withActionKey("share-rule-remove", id, async (key) =>
    (await signedIn(() => unwrap(api.DELETE("/v1/ruxstar/institution-share-rules/{id}", { ...rule(id), ...keyed(key) })))).data,
  );