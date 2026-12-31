import { signedIn } from "./account";
import { api, newIdempotencyKey, unwrap } from "./client";
import type { Parcel } from "./orders";
import { readPrivateFile } from "./private-files";
import type { paths } from "./schema";
import type { Page } from "./social";

type Json<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends {
  responses: { 200: { content: { "application/json": infer B } } };
}
  ? B
  : never;
type Query<P extends keyof paths> = paths[P] extends { get: { parameters: { query?: infer Q } } } ? NonNullable<Q> : never;

export type Access = Json<"/v1/ruxstar/access", "get">["data"];
export type Permission = Access["permissions"][number];
export type Overview = Json<"/v1/ruxstar/overview", "get">["data"];
export type ReportCase = Json<"/v1/ruxstar/reports", "get">["data"][number];
export type ReportStatus = NonNullable<Query<"/v1/ruxstar/reports">["status"]>;
export type PersonCase = Json<"/v1/ruxstar/reports/people", "get">["data"][number];
export type UserRow = Json<"/v1/ruxstar/users", "get">["data"][number];
export type UserDetail = Json<"/v1/ruxstar/users/{id}", "get">["data"];
export type UserStatus = UserRow["status"];
export type StaffMember = Json<"/v1/ruxstar/staff", "get">["data"][number];
export type ModuleSettings = Json<"/v1/ruxstar/modules", "get">["data"][number];
export type ModuleName = ModuleSettings["module"];
export type ModulePatch = paths["/v1/ruxstar/modules/{module}"]["patch"]["requestBody"]["content"]["application/json"];
export type AuditEntry = Json<"/v1/ruxstar/audit", "get">["data"][number];
/** `from` is inclusive and `to` exclusive, both ISO date-times. */
export type AuditFilter = Omit<Query<"/v1/ruxstar/audit">, "cursor" | "limit"> & { from?: string; to?: string };

const toPage = <T>(envelope: { data: T[]; meta: { nextCursor?: string | null } }): Page<T> => ({
  items: envelope.data,
  nextCursor: envelope.meta.nextCursor ?? null,
});
const keyed = (key: string) => ({ headers: { "Idempotency-Key": key } });

export const getAccess = async () => (await signedIn(() => unwrap(api.GET("/v1/ruxstar/access")))).data;

export const getOverview = async () => (await signedIn(() => unwrap(api.GET("/v1/ruxstar/overview")))).data;

// Console numbers: people, each module, money and queues. Counted at most once a minute on each server.

export type Stats = Json<"/v1/ruxstar/stats", "get">["data"];
export type ModuleStats = Stats["modules"][number];
export type StatsModule = ModuleStats["module"];

export type Trends = Json<"/v1/ruxstar/trends", "get">["data"];
export type TrendsFilter = Query<"/v1/ruxstar/trends">;

/** Counted live, by the same rules as the numbers above. */
export const getTrends = async (query: TrendsFilter) => (await signedIn(() => unwrap(api.GET("/v1/ruxstar/trends", { params: { query } })))).data;

/** With `module`, only that module's block; people, money and queues are then null. */
export const getStats = async (module?: StatsModule) =>
  (await signedIn(() => unwrap(api.GET("/v1/ruxstar/stats", { params: { query: module ? { module } : {} } })))).data;

// Reported posts.

/** Only the cases given to you. */
const mineOnly = (mine: boolean) => (mine ? { assignee: "me" as const } : {});

export const reportQueue = async (status: ReportStatus, cursor?: string, mine = false) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/reports", { params: { query: { status, cursor, ...mineOnly(mine) } } }))));

export const keepPost = async (postId: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/reports/{postId}/keep", { params: { path: { postId } }, ...keyed(key) })))).data;

export const removePost = async (postId: string, reason: string, key = newIdempotencyKey()) =>
  (
    await signedIn(() =>
      unwrap(api.POST("/v1/ruxstar/reports/{postId}/remove", { params: { path: { postId } }, body: { reason }, ...keyed(key) })),
    )
  ).data;

// Reported people.

export const personQueue = async (status: ReportStatus, cursor?: string, mine = false) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/reports/people", { params: { query: { status, cursor, ...mineOnly(mine) } } }))));

/** To act on the account instead, put it on hold; that closes these too. */
export const dismissPerson = async (userId: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/reports/people/{userId}/dismiss", { params: { path: { userId } }, ...keyed(key) })))).data;

// Print order problems.

export type StaffOrder = Json<"/v1/ruxstar/reports/orders/{id}", "get">["data"];
export type ProblemStatus = NonNullable<Query<"/v1/ruxstar/reports/orders">["status"]>;
export type SettleBody = paths["/v1/ruxstar/reports/orders/{id}/settle"]["post"]["requestBody"]["content"]["application/json"];

export const orderProblems = async (status: ProblemStatus, cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/reports/orders", { params: { query: { status, cursor } } }))));

export const settleOrder = async (id: string, body: SettleBody, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/reports/orders/{id}/settle", { params: { path: { id } }, body, ...keyed(key) })))).data;

// Payouts and held money.

export type StaffPayout = Json<"/v1/ruxstar/payouts", "get">["data"][number];
export type PayoutStatus = StaffPayout["status"];
export type HeldOrder = Json<"/v1/ruxstar/held-orders", "get">["data"][number];

export const listPayouts = async (status: PayoutStatus, cursor?: string, paidSince?: "month") =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/payouts", { params: { query: { status, ...(paidSince ? { paidSince } : {}), cursor } } }))));

/** Asks Cashfree now; it is sent again only if Cashfree never got it. */
export const checkPayout = async (id: string) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/payouts/{id}/check", { params: { path: { id } } })))).data;

const HELD_MODULES = ["pod", "events", "coaching", "stays", "turf", "shop", "grocery", "gigs", "salon", "clinic", "halls", "gym"] as const;
type HeldModule = (typeof HELD_MODULES)[number];
const heldModule = (value?: string): HeldModule | undefined => (value && (HELD_MODULES as readonly string[]).includes(value) ? (value as HeldModule) : undefined);

export const heldOrders = async (orderNo: number | undefined, cursor?: string, balances?: { module?: string }) => {
  const only = heldModule(balances?.module);
  return toPage(
    await signedIn(() =>
      unwrap(
        api.GET("/v1/ruxstar/held-orders", {
          params: { query: { ...(balances ? { balances: true, ...(only ? { module: only } : {}) } : {}), ...(orderNo ? { orderNo } : {}), cursor } },
        }),
      ),
    ),
  );
};

export type PodOrderRow = Json<"/v1/ruxstar/pod-orders", "get">["data"][number];

export const podOrders = async (when: "today" | "week" | "open" | undefined, cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/pod-orders", { params: { query: { ...(when ? { when } : {}), cursor } } }))));

/** The reason goes to the audit log; the vendor is told it was released early. */
export const releaseHeld = async (id: string, reason: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/held-orders/{id}/release", { params: { path: { id } }, body: { reason }, ...keyed(key) })))).data;

// What Ruxstar earns on each order.

export type EarningsRow = Json<"/v1/ruxstar/earnings", "get">["data"][number];
export type EarningsSummary = Json<"/v1/ruxstar/earnings/summary", "get">["data"];
export type EarningsFilter = { from: string; to: string; module?: Business["module"] };

export const listEarnings = async (filter: EarningsFilter, cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/earnings", { params: { query: { ...filter, cursor } } }))));

export const earningsSummary = async (query: EarningsFilter) => (await signedIn(() => unwrap(api.GET("/v1/ruxstar/earnings/summary", { params: { query } })))).data;

/** Admins only. Payments from now on are estimated at it; no money moves. */
export const setGatewayRate = async (bps: number, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.PUT("/v1/ruxstar/earnings/gateway-rate", { body: { bps }, ...keyed(key) })))).data;

// Refunds that haven't gone through, and payments no order has.

export type StaffRefund = Json<"/v1/ruxstar/refunds", "get">["data"][number];

export const listRefunds = async (status: "failed" | "pending") =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/refunds", { params: { query: { status } } }))));

/** Cashfree is asked about the last attempt first, so the customer is never refunded twice. */
export const retryRefund = async (refund: StaffRefund, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/refunds/{id}/retry", { params: { path: { id: refund.id } }, body: { module: refund.module }, ...keyed(key) })))).data;

// Orders to deliver, and sending them again.

export type StaffDelivery = Json<"/v1/ruxstar/deliveries", "get">["data"][number];
export type StaffDeliveryDetail = Json<"/v1/ruxstar/deliveries/{kind}/{id}", "get">["data"];
export type DeliveryKind = StaffDelivery["kind"];
export type StaffTrip = NonNullable<StaffDelivery["trip"]>;
export type DeliveryAct = { do: "claim"; kind: "lost" | "damaged"; note: string } | { do: "claim-close"; claimId: string; result: "paid" | "refused"; amount?: number; note: string } | { do: "courier-attempt"; answer: "retry" | "return"; reason: string } | { do: "automatic"; parcel?: Parcel } | { do: "courier-book"; courierId: number; charge: number; parcel?: Parcel } | { do: "courier-cancel"; reason: string } | { do: "assign"; body: { carrier: "partner" } | { carrier: "team"; placeId: string } } | { do: "stop"; reason: string } | { do: "ask-shop" } | { do: "courier"; body: CourierSlip } | { do: "courier-delivered" } | { do: "courier-back"; reason: string } | { do: "handle"; on: boolean };
export interface CourierSlip {
  name: string;
  reference: string;
  trackingUrl: string | null;
}
export interface DeliveryFilter {
  status: "new" | "waiting" | "stopped" | "moving" | "delivered";
  kind?: DeliveryKind;
  /** A shop, a city or an order number. */
  q?: string;
}

export const listDeliveries = async (filter: DeliveryFilter) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/deliveries", { params: { query: filter } }))));

export type CourierPrices = Json<"/v1/ruxstar/deliveries/{kind}/{id}/courier-prices", "post">["data"];
export type CourierOffer = CourierPrices["offers"][number];
/** Asked from Shiprocket each time; nothing is booked. */
export const courierPrices = async (kind: DeliveryKind, id: string, parcel?: Parcel) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/courier-prices", { params: { path: { kind, id } }, body: parcel ? { parcel } : {} })))).data;

export type CourierCharge = Json<"/v1/ruxstar/courier-charges", "get">["data"][number];
/** A report only: nothing is taken or given back. */
export const listCourierCharges = async () => toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/courier-charges"))));

export type DeliveryReport = Json<"/v1/ruxstar/delivery-report", "get">["data"];
export type ReportLine = DeliveryReport["lines"][number];
export const getDeliveryReport = async (days: number, city?: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/ruxstar/delivery-report", { params: { query: { days, ...(city ? { city } : {}) } } })))).data;

export const getDelivery = async (kind: DeliveryKind, id: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/ruxstar/deliveries/{kind}/{id}", { params: { path: { kind, id } } })))).data;

/** Sends the order again, by a rider, the shop or a courier, or stops the way it is going. An order never goes two ways at once. */
export const actOnDelivery = async (kind: DeliveryKind, id: string, act: DeliveryAct, key = newIdempotencyKey()) => {
  const params = { path: { kind, id } };
  const send = () =>
    act.do === "assign"
      ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/assign", { params, body: act.body, ...keyed(key) }))
      : act.do === "stop"
        ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/stop", { params, body: { reason: act.reason }, ...keyed(key) }))
        : act.do === "automatic"
          ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/automatic", { params, body: act.parcel ? { parcel: act.parcel } : {}, ...keyed(key) }))
        : act.do === "courier-book"
          ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/courier-book", { params, body: { courierId: act.courierId, charge: act.charge, ...(act.parcel ? { parcel: act.parcel } : {}) }, ...keyed(key) }))
        : act.do === "claim"
          ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/claims", { params, body: { kind: act.kind, note: act.note }, ...keyed(key) }))
        : act.do === "claim-close"
          ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/claims/{claimId}/close", { params: { path: { kind, id, claimId: act.claimId } }, body: { result: act.result, note: act.note, ...(act.amount ? { amount: act.amount } : {}) }, ...keyed(key) }))
        : act.do === "courier-attempt"
          ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/courier-attempt", { params, body: { do: act.answer, reason: act.reason }, ...keyed(key) }))
        : act.do === "courier-cancel"
          ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/courier-cancel", { params, body: { reason: act.reason }, ...keyed(key) }))
        : act.do === "courier"
          ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/courier", { params, body: act.body, ...keyed(key) }))
          : act.do === "courier-back"
            ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/courier-back", { params, body: { reason: act.reason }, ...keyed(key) }))
            : act.do === "courier-delivered"
              ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/courier-delivered", { params, ...keyed(key) }))
              : act.do === "handle"
                ? unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/handle", { params, body: { on: act.on }, ...keyed(key) }))
                : unwrap(api.POST("/v1/ruxstar/deliveries/{kind}/{id}/ask-shop", { params, ...keyed(key) }));
  return (await signedIn(send)).data;
};

export const unmatchedPayments = async () => toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/unmatched-payments"))));

// Coupons.

export type ManagedCoupon = Json<"/v1/ruxstar/coupons", "get">["data"][number];
export type CouponFunder = ManagedCoupon["fundedBy"];
export type NewCoupon = paths["/v1/ruxstar/coupons"]["post"]["requestBody"]["content"]["application/json"];
export type CouponPatch = paths["/v1/ruxstar/coupons/{id}"]["patch"]["requestBody"]["content"]["application/json"];

export const listCoupons = async (funder: CouponFunder, code: string | undefined, cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/coupons", { params: { query: { ...(code ? { code } : { funder }), cursor } } }))));

export const createCoupon = async (body: NewCoupon, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/coupons", { body, ...keyed(key) })))).data;

/** On a vendor's coupon only `active` can change. */
export const updateCoupon = async (id: string, body: CouponPatch) =>
  (await signedIn(() => unwrap(api.PATCH("/v1/ruxstar/coupons/{id}", { params: { path: { id } }, body })))).data;

// People.

export type PeopleFilter = Omit<Query<"/v1/ruxstar/users">, "q" | "status" | "cursor" | "limit">;

export const findUsers = async (
  q: string,
  status: UserStatus | undefined,
  cursor?: string,
  extra: PeopleFilter = {},
) =>
  toPage(
    await signedIn(() =>
      unwrap(
        api.GET("/v1/ruxstar/users", {
          params: { query: { ...(q.trim() ? { q: q.trim() } : {}), ...(status ? { status } : {}), ...extra, cursor } },
        }),
      ),
    ),
  );

export const getUser = async (id: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/ruxstar/users/{id}", { params: { path: { id } } })))).data;

export const suspendUser = async (id: string, reason: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/users/{id}/suspend", { params: { path: { id } }, body: { reason }, ...keyed(key) })))).data;

export const unlockUser = async (id: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/users/{id}/unlock", { params: { path: { id } }, ...keyed(key) })))).data;

export const signOutUser = async (id: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/users/{id}/sign-out", { params: { path: { id } }, ...keyed(key) })))).data;

// Ruxstar staff, admins only.

export const listStaff = async () => (await signedIn(() => unwrap(api.GET("/v1/ruxstar/staff")))).data;

export type StaffGrant = paths["/v1/ruxstar/staff/{userId}"]["put"]["requestBody"]["content"]["application/json"];

export const saveStaff = async (userId: string, grant: StaffGrant, key = newIdempotencyKey()) =>
  (
    await signedIn(() =>
      unwrap(api.PUT("/v1/ruxstar/staff/{userId}", { params: { path: { userId } }, body: grant, ...keyed(key) })),
    )
  ).data;

export const removeStaff = async (userId: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.DELETE("/v1/ruxstar/staff/{userId}", { params: { path: { userId } }, ...keyed(key) })))).data;

// Sensitive changes that need a second person when staff make them.

export type Approval = Json<"/v1/ruxstar/approvals", "get">["data"][number];
// Who is on each case waiting for review. Every kind answers alike.

export type CaseKind = "kyc" | "post" | "person" | "review" | "objection";
export type CaseWork = Json<"/v1/ruxstar/cases/kyc", "get">["data"][number];
export type CaseReviewer = Json<"/v1/ruxstar/cases/kyc/{id}/reviewers", "get">["data"][number];

export const caseWork = async (kind: CaseKind, ids: string[]) =>
  (await signedIn(() => unwrap(api.GET(`/v1/ruxstar/cases/${kind}` as "/v1/ruxstar/cases/kyc", { params: { query: { ids: ids.join(",") } } })))).data;
export const caseReviewers = async (kind: CaseKind, id: string) =>
  (await signedIn(() => unwrap(api.GET(`/v1/ruxstar/cases/${kind}/{id}/reviewers` as "/v1/ruxstar/cases/kyc/{id}/reviewers", { params: { path: { id } } })))).data;
export const assignCase = async (kind: CaseKind, id: string, assigneeId: string | null, key = newIdempotencyKey()) =>
  (
    await signedIn(() =>
      unwrap(api.PUT(`/v1/ruxstar/cases/${kind}/{id}/assignee` as "/v1/ruxstar/cases/kyc/{id}/assignee", { params: { path: { id } }, body: { assigneeId }, ...keyed(key) })),
    )
  ).data;

export type ApprovalAsk = paths["/v1/ruxstar/approvals"]["post"]["requestBody"]["content"]["application/json"];

export const listApprovals = async (status: Approval["status"], cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/approvals", { params: { query: { status, cursor } } }))));

export const askApproval = async (ask: ApprovalAsk, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/approvals", { body: ask, ...keyed(key) })))).data;

export const decideApproval = async (id: string, approve: boolean, note?: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/approvals/{id}/decide", { params: { path: { id } }, body: { approve, note }, ...keyed(key) })))).data;

// Modules.

export const listModules = async () => (await signedIn(() => unwrap(api.GET("/v1/ruxstar/modules")))).data;

export const updateModule = async (module: ModuleName, patch: ModulePatch, key = newIdempotencyKey()) =>
  (
    await signedIn(() =>
      unwrap(api.PATCH("/v1/ruxstar/modules/{module}", { params: { path: { module } }, body: patch, ...keyed(key) })),
    )
  ).data;

export type ModuleTester = Json<"/v1/ruxstar/modules/{module}/testers", "get">["data"][number];

/** Who can use a module while it's switched off, besides Ruxstar staff. */
export const moduleTesters = async (module: ModuleName) =>
  (await signedIn(() => unwrap(api.GET("/v1/ruxstar/modules/{module}/testers", { params: { path: { module } } })))).data;

/** Takes effect within seconds; adding someone twice changes nothing. Answers the whole list. */
export const addModuleTester = async (module: ModuleName, userId: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.PUT("/v1/ruxstar/modules/{module}/testers/{userId}", { params: { path: { module, userId } }, ...keyed(key) })))).data;

/** What they booked or set up stays as it is. Answers the whole list. */
export const removeModuleTester = async (module: ModuleName, userId: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.DELETE("/v1/ruxstar/modules/{module}/testers/{userId}", { params: { path: { module, userId } }, ...keyed(key) })))).data;

// Vendors' businesses.

export type BusinessRow = Json<"/v1/ruxstar/businesses", "get">["data"][number];
export type Business = BusinessRow["business"];
export type BusinessCase = Json<"/v1/ruxstar/businesses/{id}", "get">["data"];
export type BusinessFilter = Omit<Query<"/v1/ruxstar/businesses">, "cursor" | "limit">;
export type BusinessState = NonNullable<BusinessFilter["state"]>;

export const findBusinesses = async (filter: BusinessFilter, cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/businesses", { params: { query: { ...filter, cursor } } }))));

export const getBusiness = async (id: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/ruxstar/businesses/{id}", { params: { path: { id } } })))).data;

export type BusinessChange = paths["/v1/ruxstar/businesses/{id}"]["patch"]["requestBody"]["content"]["application/json"]["change"];
/** Admins only; staff get APPROVAL_NEEDED and ask a second person. The vendor reads the reason. */
export const correctBusiness = async (id: string, change: BusinessChange, reason: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.PATCH("/v1/ruxstar/businesses/{id}", { params: { path: { id } }, body: { change, reason }, ...keyed(key) })))).data;

export const getBusinessTeam = async (id: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/ruxstar/businesses/{id}/team", { params: { path: { id } } })))).data;

/** The person and the vendor both see the reason. */
export const removeFromTeam = async (id: string, memberId: string, reason: string, key = newIdempotencyKey()) => {
  await signedIn(() => unwrap(api.POST("/v1/ruxstar/businesses/{id}/team/{memberId}/remove", { params: { path: { id, memberId } }, body: { reason }, ...keyed(key) })));
};

/** The vendor is told the reason. */
export const holdBusiness = async (id: string, reason: string, key = newIdempotencyKey()) =>
  (
    await signedIn(() =>
      unwrap(api.POST("/v1/ruxstar/businesses/{id}/suspend", { params: { path: { id } }, body: { reason }, ...keyed(key) })),
    )
  ).data;

export const restoreBusiness = async (id: string, key = newIdempotencyKey()) =>
  (await signedIn(() => unwrap(api.POST("/v1/ruxstar/businesses/{id}/restore", { params: { path: { id } }, ...keyed(key) })))).data;

/** Business types and print products by id, the same lists the app's Add a business screens use. */
export type BusinessCatalog = Json<"/v1/vendor/catalog", "get">["data"];

let catalog: Promise<BusinessCatalog> | null = null;
export const getBusinessCatalog = () =>
  (catalog ??= signedIn(() => unwrap(api.GET("/v1/vendor/catalog"))).then(
    (res) => res.data,
    (err) => {
      catalog = null;
      throw err;
    },
  ));

// Audit log.

export const auditLog = async (filter: AuditFilter, cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/ruxstar/audit", { params: { query: { ...filter, cursor } } }))));

/** The same entries as a CSV file, up to 5,000. */
export const auditCsv = (filter: AuditFilter) => signedIn(() => readPrivateFile(`/v1/ruxstar/audit/export?${new URLSearchParams(filter as Record<string, string>)}`));

export type CourierClaim = NonNullable<StaffDeliveryDetail["claims"]>[number];
