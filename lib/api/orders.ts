import { signedIn } from "./account";
import { api, API_URL, ApiError, unwrap, type ApiErrorBody } from "./client";
import type { paths } from "./schema";
import type { Page } from "./social";
import { money, OPTION_LABELS, type ShopProduct } from "./shops";

type Json<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends {
  responses: { 200: { content: { "application/json": { data: infer D } } } };
}
  ? D
  : never;

export type Order = Json<"/v1/pod/orders/{id}", "get">;
export type OrderStatus = Order["status"];
export type Quote = Json<"/v1/pod/quote", "post">;
export type QuoteBody = paths["/v1/pod/quote"]["post"]["requestBody"]["content"]["application/json"];
export type OrderAddress = Order["address"];
export type PrintFile = Order["files"][number];
export type ShopOrder = Json<"/v1/vendor/orders/{id}", "get">;
/** The shop's money is null without `earnings.view`, and `refundable` is 0 without `orders.refund`. */
export type TeamOrder = Json<"/v1/employment/orders/{id}", "get">;
export type ShopOrderView = NonNullable<NonNullable<paths["/v1/vendor/orders"]["get"]["parameters"]["query"]>["view"]>;
export type Parcel = NonNullable<paths["/v1/vendor/orders/{id}/status"]["post"]["requestBody"]["content"]["application/json"]["parcel"]>;
export type ShopStatus = paths["/v1/vendor/orders/{id}/status"]["post"]["requestBody"]["content"]["application/json"]["status"];
export type OrderRefund = Order["refunds"][number];
export type OrderProblem = NonNullable<Order["problem"]>;
export type ProblemKind = OrderProblem["kind"];
export type GeoPoint = NonNullable<OrderAddress["point"]>;
/** The customer's: who is bringing it, and the code to give at the door. Null while the shop delivers it itself. */
export type CustomerDelivery = NonNullable<Order["delivery"]>;
/** The shop's: the same, plus the job, the partner's pay and how long an offer waits. */
export type ShopDelivery = NonNullable<ShopOrder["delivery"]>;
export type OrderDelivery = Pick<CustomerDelivery, "carrier" | "status" | "rider">;
export type DeliveryStatus = CustomerDelivery["status"];
export type VehicleType = NonNullable<CustomerDelivery["rider"]>["vehicle"]["type"];
/** GET …/orders/:id/delivery: who can take a ready order. The shop can always deliver it itself. */
export type DeliveryOptions = Json<"/v1/vendor/orders/{id}/delivery", "get">;
export type AssignChoice = paths["/v1/vendor/orders/{id}/delivery"]["post"]["requestBody"]["content"]["application/json"];
type CreateBody = paths["/v1/pod/orders"]["post"]["requestBody"]["content"]["application/json"];

export const PRINT_FILE_MAX_BYTES = 25 * 1024 * 1024;
export const PRINT_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;

/** The spec has no body for this route (it is the raw file), so it skips the typed client. */
async function postFile(file: File): Promise<PrintFile> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/v1/pod/files`, {
      method: "POST",
      credentials: "include",
      headers: { "X-Client": "web", "Content-Type": file.type || "application/octet-stream", "X-File-Name": encodeURIComponent(file.name) },
      body: file,
    });
  } catch {
    throw new ApiError(0, "NETWORK", "The upload stopped. Check your connection and try again.");
  }
  const body = (await response.json().catch(() => null)) as { data?: PrintFile; error?: ApiErrorBody } | null;
  if (response.ok && body?.data) return body.data;
  if (body?.error) throw new ApiError(response.status, body.error.code, body.error.message, body.error.details);
  throw new ApiError(response.status, "INTERNAL", "Something went wrong on our side.");
}

export const uploadPrintFile = (file: File) => signedIn(() => postFile(file));

export const quoteOrder = async (body: QuoteBody) => (await signedIn(() => unwrap(api.POST("/v1/pod/quote", { body })))).data;

/** Opens a file that isn't ordered yet with only these pages, as the shop would get it. */
export const previewFileLink = async (fileId: string, pages: string | undefined) =>
  (await signedIn(() => unwrap(api.GET("/v1/pod/files/{fileId}/preview", { params: { path: { fileId }, query: { pages } } })))).data;

export const placeOrder = async (body: CreateBody, idempotencyKey: string) =>
  (await signedIn(() => unwrap(api.POST("/v1/pod/orders", { body, headers: { "Idempotency-Key": idempotencyKey } })))).data;

export const payOrder = async (id: string, returnTo: string) =>
  (await signedIn(() => unwrap(api.POST("/v1/pod/orders/{id}/pay", { params: { path: { id } }, body: { returnTo } })))).data;

export const myOrders = async (cursor?: string): Promise<Page<Order>> => {
  const envelope = await signedIn(() => unwrap(api.GET("/v1/pod/orders", { params: { query: { cursor } } })));
  return { items: envelope.data, nextCursor: envelope.meta.nextCursor ?? null };
};

export const getOrder = async (id: string) => (await signedIn(() => unwrap(api.GET("/v1/pod/orders/{id}", { params: { path: { id } } })))).data;

export const cancelOrder = async (id: string, idempotencyKey: string) =>
  (await signedIn(() => unwrap(api.POST("/v1/pod/orders/{id}/cancel", { params: { path: { id } }, headers: { "Idempotency-Key": idempotencyKey } })))).data;

export const rateDelivery = async (id: string, body: { stars: number; text: string | null }) =>
  (await signedIn(() => unwrap(api.PUT("/v1/pod/orders/{id}/delivery-rating", { params: { path: { id } }, body })))).data;

export const orderFileLink = async (id: string, fileId: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/pod/orders/{id}/files/{fileId}", { params: { path: { id, fileId } } })))).data;

export const reportProblem = async (id: string, body: { kind: ProblemKind; note: string }, idempotencyKey: string) =>
  (await signedIn(() => unwrap(api.POST("/v1/pod/orders/{id}/problem", { params: { path: { id } }, body, headers: { "Idempotency-Key": idempotencyKey } })))).data;

/** The spec has no body for this route (it is the raw image), so it skips the typed client. */
async function postPhoto<T>(path: string, photo: Blob, key: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/v1${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "X-Client": "web", "Content-Type": photo.type, "Idempotency-Key": key },
      body: photo,
    });
  } catch {
    throw new ApiError(0, "NETWORK", "The photo didn't upload. Check your connection and try again.");
  }
  const body = (await response.json().catch(() => null)) as { data?: T; error?: ApiErrorBody } | null;
  if (response.ok && body?.data) return body.data;
  if (body?.error) throw new ApiError(response.status, body.error.code, body.error.message, body.error.details);
  throw new ApiError(response.status, "INTERNAL", "Something went wrong on our side.");
}

export const addProblemPhoto = (id: string, photo: Blob, key: string) => signedIn(() => postPhoto<Order>(`/pod/orders/${id}/problem/photos`, photo, key));

export type DesignCheck = NonNullable<Order["designCheck"]>;
/** Approves the picture of the design, or says what to change. */
export const answerDesign = async (id: string, body: { answer: "approve" | "changes"; pictureId: string; changes?: string }, idempotencyKey: string) =>
  (await signedIn(() => unwrap(api.POST("/v1/pod/orders/{id}/design", { params: { path: { id } }, body, headers: { "Idempotency-Key": idempotencyKey } })))).data;
export const sendShopDesign = (id: string, photo: Blob, key: string) => signedIn(() => postPhoto<ShopOrder>(`/vendor/orders/${id}/design`, photo, key));
export const sendTeamDesign = (id: string, photo: Blob, key: string) => signedIn(() => postPhoto<TeamOrder>(`/employment/orders/${id}/design`, photo, key));

/** Paid orders not accepted yet, in print, shops and groceries, the soonest to run out first. */
export const waitingOrders = async () => (await signedIn(() => unwrap(api.GET("/v1/vendor/orders/waiting")))).data;

export const shopOrders = async (view: ShopOrderView, cursor?: string, business?: string): Promise<Page<ShopOrder>> => {
  const envelope = await signedIn(() => unwrap(api.GET("/v1/vendor/orders", { params: { query: { view, cursor, business } } })));
  return { items: envelope.data, nextCursor: envelope.meta.nextCursor ?? null };
};

/** One paid order to any of your shops: `print` for print shops, `store` for local shops and groceries. */
export type Sale = Json<"/v1/vendor/orders/all", "get">[number];

export const allSales = async (filters: { view?: ShopOrderView; business?: string; from?: string; to?: string }, cursor?: string): Promise<Page<Sale>> => {
  const envelope = await signedIn(() => unwrap(api.GET("/v1/vendor/orders/all", { params: { query: { ...filters, cursor } } })));
  return { items: envelope.data, nextCursor: envelope.meta.nextCursor ?? null };
};

export const getShopOrder = async (id: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/vendor/orders/{id}", { params: { path: { id } } })))).data;

export const moveShopOrder = async (id: string, status: ShopStatus, reason: string | undefined, idempotencyKey: string, parcel?: Parcel) =>
  (
    await signedIn(() =>
      unwrap(
        api.POST("/v1/vendor/orders/{id}/status", {
          params: { path: { id } },
          headers: { "Idempotency-Key": idempotencyKey },
          body: { status, ...(reason ? { reason } : {}), ...(parcel ? { parcel } : {}) },
        }),
      ),
    )
  ).data;

export const shopOrderFileLink = async (id: string, fileId: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/vendor/orders/{id}/files/{fileId}", { params: { path: { id, fileId } } })))).data;

/** Out of the shop's share, up to `refundable`; the order carries on. */
export const refundShopOrder = async (id: string, amount: number, reason: string, idempotencyKey: string) =>
  (
    await signedIn(() =>
      unwrap(api.POST("/v1/vendor/orders/{id}/refund", { params: { path: { id } }, body: { amount, reason }, headers: { "Idempotency-Key": idempotencyKey } })),
    )
  ).data;

/** While it is being made: the ready date moves on by `days`, and the customer sees why. */
export const delayShopOrder = async (id: string, days: number, reason: string, idempotencyKey: string) =>
  (
    await signedIn(() =>
      unwrap(api.POST("/v1/vendor/orders/{id}/ready-date", { params: { path: { id } }, body: { days, reason }, headers: { "Idempotency-Key": idempotencyKey } })),
    )
  ).data;

export const shopDeliveryOptions = async (id: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/vendor/orders/{id}/delivery", { params: { path: { id } } })))).data;

/** A ready order, with someone on the team or offered to Ruxstar partners in the shop's city. */
export const assignShopDelivery = async (id: string, choice: AssignChoice, idempotencyKey: string) =>
  (
    await signedIn(() =>
      unwrap(api.POST("/v1/vendor/orders/{id}/delivery", { params: { path: { id } }, body: choice, headers: { "Idempotency-Key": idempotencyKey } })),
    )
  ).data;

/** Before pickup only. */
export const cancelShopDelivery = async (id: string) =>
  (await signedIn(() => unwrap(api.DELETE("/v1/vendor/orders/{id}/delivery", { params: { path: { id } } })))).data;

/** A shop's orders for someone on its team; `placeId` is their place there. */
export const teamOrders = async (placeId: string, view: ShopOrderView, cursor?: string): Promise<Page<TeamOrder>> => {
  const envelope = await signedIn(() => unwrap(api.GET("/v1/employment/{id}/orders", { params: { path: { id: placeId }, query: { view, cursor } } })));
  return { items: envelope.data, nextCursor: envelope.meta.nextCursor ?? null };
};

export const getTeamOrder = async (id: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/employment/orders/{id}", { params: { path: { id } } })))).data;

/** `orders.move`, or `orders.reject` to turn it down. */
export const moveTeamOrder = async (id: string, status: ShopStatus, reason: string | undefined, idempotencyKey: string, parcel?: Parcel) =>
  (
    await signedIn(() =>
      unwrap(
        api.POST("/v1/employment/orders/{id}/status", {
          params: { path: { id } },
          headers: { "Idempotency-Key": idempotencyKey },
          body: { status, ...(reason ? { reason } : {}), ...(parcel ? { parcel } : {}) },
        }),
      ),
    )
  ).data;

export const teamOrderFileLink = async (id: string, fileId: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/employment/orders/{id}/files/{fileId}", { params: { path: { id, fileId } } })))).data;

export const refundTeamOrder = async (id: string, amount: number, reason: string, idempotencyKey: string) =>
  (
    await signedIn(() =>
      unwrap(api.POST("/v1/employment/orders/{id}/refund", { params: { path: { id } }, body: { amount, reason }, headers: { "Idempotency-Key": idempotencyKey } })),
    )
  ).data;

/** `orders.move`, like the owner's. */
export const delayTeamOrder = async (id: string, days: number, reason: string, idempotencyKey: string) =>
  (
    await signedIn(() =>
      unwrap(api.POST("/v1/employment/orders/{id}/ready-date", { params: { path: { id } }, body: { days, reason }, headers: { "Idempotency-Key": idempotencyKey } })),
    )
  ).data;

/** `orders.move`, like the owner's. */
export const teamDeliveryOptions = async (id: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/employment/orders/{id}/delivery", { params: { path: { id } } })))).data;

export const assignTeamDelivery = async (id: string, choice: AssignChoice, idempotencyKey: string) =>
  (
    await signedIn(() =>
      unwrap(api.POST("/v1/employment/orders/{id}/delivery", { params: { path: { id } }, body: choice, headers: { "Idempotency-Key": idempotencyKey } })),
    )
  ).data;

export const cancelTeamDelivery = async (id: string) =>
  (await signedIn(() => unwrap(api.DELETE("/v1/employment/orders/{id}/delivery", { params: { path: { id } } })))).data;

// Words and lines, the same as the app.

export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: "Waiting for payment",
  placed: "Waiting for the shop",
  accepted: "Accepted",
  printing: "Printing",
  ready: "Ready",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  rejected: "Turned down",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const SHOP_STATUS_LABEL: Record<OrderStatus, string> = { ...STATUS_LABEL, placed: "New", awaiting_payment: "Not paid" };

export const STATUS_TONE: Record<OrderStatus, "neutral" | "solid" | "success" | "warning" | "danger"> = {
  awaiting_payment: "warning",
  placed: "solid",
  accepted: "solid",
  printing: "solid",
  ready: "solid",
  out_for_delivery: "solid",
  delivered: "success",
  rejected: "danger",
  cancelled: "neutral",
  refunded: "neutral",
};

export const isFinished = (status: OrderStatus) => ["delivered", "rejected", "cancelled", "refunded"].includes(status);
/** Turned down, cancelled or refunded in full: nothing left to make. */
export const isClosed = (status: OrderStatus) => status === "rejected" || status === "cancelled" || status === "refunded";

/** After delivery the customer can open the files for 7 days, then they are deleted. The shop can for 24 hours. */
const FILES_KEPT_MS = { customer: 7 * 24 * 60 * 60_000, shop: 24 * 60 * 60_000 };
export const filesKept = (order: Pick<Order, "status" | "deliveredAt">, who: "customer" | "shop", now = Date.now()) =>
  !isClosed(order.status) && !(order.status === "delivered" && order.deliveredAt && now > Date.parse(order.deliveredAt) + FILES_KEPT_MS[who]);

export const PROBLEM_LABEL: Record<ProblemKind, string> = {
  not_received: "It didn't arrive",
  wrong_item: "Wrong print",
  poor_quality: "Poor print quality",
  damaged: "Arrived damaged",
  other: "Something else",
};
export const PROBLEM_KINDS = Object.keys(PROBLEM_LABEL) as ProblemKind[];
export const PROBLEM_PHOTOS_MAX = 3;

/** "Thu, 14 Nov" */
export const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

export const refundLine = (refund: OrderRefund) =>
  refund.status === "done" ? `${money(refund.amount)} refunded to how you paid. Banks take up to 7 days to show it.` : `Refunding ${money(refund.amount)}…`;

/** What Ruxstar decided, in the customer's words or the shop's. */
export function resolutionLine(problem: OrderProblem, forShop: boolean): string {
  const r = problem.resolution;
  if (!r) return forShop ? "Ruxstar is looking into it. Your share is held until then." : "Ruxstar is looking into it and will reply here.";
  if (r.outcome === "dismissed") return `Closed without a refund: ${r.note}`;
  return `${money(r.amount)} refunded${forShop && r.outcome === "partial" ? " from your share" : ""}: ${r.note}`;
}

/** A pickup order's own words for being ready and handed over. */
export const statusLabel = (order: Pick<Order, "status"> & { method?: Order["method"] }, labels: Record<OrderStatus, string> = STATUS_LABEL) =>
  order.method === "pickup" && order.status === "ready" ? "Ready to collect" : order.method === "pickup" && order.status === "delivered" ? "Collected" : labels[order.status];

const PATH: OrderStatus[] = ["placed", "accepted", "printing", "ready", "out_for_delivery", "delivered"];

/** Every step on the way, with when it happened. Skipped steps count as done. */
export function progressOf(order: Pick<Order, "status" | "timeline"> & { method?: Order["method"] }) {
  const path = order.method === "pickup" ? PATH.filter((s) => s !== "out_for_delivery") : PATH;
  const reached = path.indexOf(order.status);
  return path.map((status, i) => ({
    status,
    label: statusLabel({ status, method: order.method }),
    at: i <= reached ? order.timeline.find((t) => path.indexOf(t.status) >= i)?.at : undefined,
  }));
}

export function choiceLine(order: Pick<Order, "options" | "colour"> & { price?: Pick<Order["price"], "parts"> }) {
  const parts = Object.entries(order.options).map(([option, value]) => (option === "doubleSided" ? value : `${OPTION_LABELS[option] ?? option} ${value}`));
  const mixed = order.price?.parts?.some((p) => p.what === "bw") && order.price.parts.some((p) => p.what === "color");
  if (order.colour) parts.push(mixed ? "Colour and black & white pages" : order.colour === "bw" ? "Black & white" : "Colour");
  return parts.join(" · ");
}

export const quantityLine = (order: Pick<Order, "pricing" | "quantity" | "productLabel">) =>
  order.pricing === "per_page" ? `${order.quantity} ${order.quantity === 1 ? "copy" : "copies"}` : `${order.productLabel} × ${order.quantity}`;

/** "Paper size A4"; a double-sided choice already says what it is. */
const optionLine = (option: string, value: string) => (option === "doubleSided" ? value : `${OPTION_LABELS[option] ?? option} ${value}`);

/** "3 colour pages × ₹10" */
const partLine = (p: NonNullable<Quote["parts"]>[number]) =>
  `${p.units} ${p.what === "cover" ? (p.units === 1 ? "cover" : "covers") : `${p.what === "bw" ? "black & white" : "colour"} ${p.units === 1 ? "page" : "pages"}`} × ${money(p.unitPrice)}`;

type Price = Pick<Quote, "units" | "unitPrice" | "extrasPerUnit" | "extras" | "parts" | "platformFee" | "discount" | "coupon" | "delivery" | "deliveryKm"> & { deliveryKnown?: boolean };
export type CouponOffer = Quote["offers"][number];
export type AppliedCoupon = NonNullable<Quote["coupon"]>;

/** Itemised lines in paise. A coupon's line is `negative`: it comes off the items. */
export function priceLines(price: Price, pricing: "per_unit" | "per_page") {
  const unit = pricing === "per_page" ? (price.units === 1 ? "page" : "pages") : price.units === 1 ? "piece" : "pieces";
  const per = pricing === "per_page" ? "page" : "piece";
  const lines: { label: string; amount: number; negative?: boolean; text?: string }[] = price.parts?.length
    ? price.parts.map((p) => ({ label: partLine(p), amount: p.units * p.unitPrice }))
    : [{ label: `${price.units} ${unit} × ${money(price.unitPrice)}`, amount: price.units * price.unitPrice }];
  if (price.extras?.length) {
    for (const e of price.extras) lines.push({ label: `${optionLine(e.option, e.value)}, ${money(e.price)} a ${per}`, amount: price.units * e.price });
  } else if (price.extrasPerUnit) lines.push({ label: `Extras, ${money(price.extrasPerUnit)} each`, amount: price.units * price.extrasPerUnit });
  if (price.discount && price.coupon) lines.push({ label: `Coupon ${price.coupon.code} · ${price.coupon.label}`, amount: price.discount, negative: true });
  if (price.platformFee) lines.push({ label: "Platform fee", amount: price.platformFee });
  if (price.deliveryKnown === false) lines.push({ label: "Delivery", amount: price.delivery, text: price.delivery ? `From ${money(price.delivery)}, by distance` : "Depends on your address" });
  else if (price.deliveryKnown && !price.delivery) lines.push({ label: "Delivery", amount: 0, text: "Free" });
  else if (price.delivery) lines.push({ label: price.deliveryKm ? `Delivery · ${price.deliveryKm} km` : "Delivery", amount: price.delivery });
  return lines;
}

/** A rider has the order or it is offered to one: only they move it on, until it is delivered or handed back. */
export const tripActive = (delivery: Pick<OrderDelivery, "status"> | null | undefined) =>
  !!delivery && (delivery.status === "offered" || delivery.status === "accepted" || delivery.status === "picked_up");

export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  offered: "Waiting for a rider",
  accepted: "Rider on the way to the shop",
  picked_up: "Rider has it",
  delivered: "Delivered",
  cancelled: "Delivery cancelled",
};

/** "Bike TS09AB1234" */
export const vehicleLine = (vehicle: { type: VehicleType; number: string }) => `${vehicle.type === "scooter" ? "Scooter" : "Bike"} ${vehicle.number}`;

/** Size, or paper size for documents: an order can't be priced without it. */
export const requiredOption = (product: ShopProduct) => (product.pricing === "per_page" ? "paperSize" : "size");

export type SizeUnit = "cm" | "in" | "ft";
export const SIZE_UNITS: SizeUnit[] = ["cm", "in", "ft"];
/** A custom size as typed. */
export interface SizeText {
  width: string;
  height: string;
  unit: SizeUnit;
}

/** "Custom" and "Custom shape" need a width and height. */
export const isCustomSize = (value: string | undefined) => !!value?.startsWith("Custom");

export const sizeError = (text: string) => (/^\d{1,4}(\.\d{1,2})?$/.test(text.trim()) && Number(text) > 0 ? undefined : "Enter a number, such as 30 or 29.7");

/** What the API takes, or undefined until both sides are filled in. It checks the largest size and answers with the limit. */
export const customSizeOf = (size: SizeText) =>
  sizeError(size.width) || sizeError(size.height) ? undefined : { width: Number(size.width), height: Number(size.height), unit: size.unit };

/** The same limits as the API. */
export const customSizeHint = (product: string) => (product === "flex_banners" ? "Up to 10 × 20 ft (about 3 × 6 m)" : "Up to A0 (84.1 × 118.9 cm)");

/** "10 pages × 2 copies = 20 pages" */
export const pagesLine = (pages: number, copies: number) =>
  `${pages} ${pages === 1 ? "page" : "pages"} × ${copies} ${copies === 1 ? "copy" : "copies"} = ${pages * copies} ${pages * copies === 1 ? "page" : "pages"}`;

/** The pages typed for a PDF, like "1-3, 5": how many, or what to fix. Blank is every page. The same rules as the API. */
export function pickedPages(range: string, total: number): { count: number; error?: string } {
  if (!range.trim()) return { count: total };
  const picked = new Set<number>();
  for (const part of range.split(",")) {
    const match = /^\s*(\d{1,5})(?:\s*[-–]\s*(\d{1,5}))?\s*$/.exec(part);
    const from = Number(match?.[1]);
    const to = Number(match?.[2] ?? match?.[1]);
    if (!match || from < 1 || to < from) return { count: 0, error: "Type the pages like 1-3, 5." };
    if (to > total) return { count: 0, error: `There is no page ${Math.max(from, total + 1)}. This file has ${total} ${total === 1 ? "page" : "pages"}.` };
    for (let n = from; n <= to; n++) picked.add(n);
  }
  return { count: picked.size };
}

/** "4 pages (1-3, 5) · 2.1 MB" */
export const fileLine = (file: PrintFile) => `${file.pages} ${file.pages === 1 ? "page" : "pages"}${file.pageRange ? ` (${file.pageRange})` : ""} · ${fileSize(file.bytes)}`;

/** What the shop can move a paid order to next. Turning down is only before accepting; a rider's trip is theirs to move. */
export function nextSteps(order: Pick<ShopOrder, "status"> & { method?: Order["method"]; delivery?: Pick<OrderDelivery, "status"> | null; sending?: ShopOrder["sending"]; designCheck?: Pick<DesignCheck, "state"> }): ShopStatus[] {
  // The customer sees the design first; it can't be printed until they approve it.
  if (order.status === "accepted" && order.designCheck && order.designCheck.state !== "approved") return [];
  if (tripActive(order.delivery) || (order.sending && order.sending.state !== "stuck")) return [];
  switch (order.status) {
    case "placed":
      return ["accepted", "rejected"];
    case "accepted":
      return ["printing", "ready"];
    case "printing":
      return ["ready"];
    case "ready":
      return order.method === "pickup" ? ["delivered"] : ["out_for_delivery", "delivered"];
    case "out_for_delivery":
      return ["delivered"];
    default:
      return [];
  }
}

export const STEP_ACTION: Record<ShopStatus, string> = {
  accepted: "Accept order",
  rejected: "Turn down",
  printing: "Start printing",
  ready: "Mark ready",
  out_for_delivery: "Out for delivery",
  delivered: "Mark delivered",
};
export const stepAction = (order: { method?: Order["method"] }, status: ShopStatus) => (order.method === "pickup" && status === "delivered" ? "Mark collected" : STEP_ACTION[status]);

export const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
