import type { CourierCharge, CourierClaim, CourierOffer, DeliveryKind, ReportLine, StaffDelivery, StaffTrip } from "./api/admin";
import { money } from "./api/shops";

export const DELIVERY_TABS = [
  { value: "new", label: "New" },
  { value: "waiting", label: "Waiting" },
  { value: "stopped", label: "Stopped" },
  { value: "moving", label: "On the way" },
  { value: "delivered", label: "Delivered" },
] as const;
export type DeliveryTab = (typeof DELIVERY_TABS)[number]["value"];

export const NO_DELIVERIES: Record<DeliveryTab, string> = {
  new: "No orders waiting for a shop to accept.",
  stopped: "No stopped deliveries.",
  waiting: "No orders waiting for a rider.",
  moving: "No deliveries on the way.",
  delivered: "Nothing delivered in the last 90 days.",
};

export const KIND_LABEL: Record<DeliveryKind, string> = { print: "Print", shop: "Shop", grocery: "Grocery" };
const ORDER_STATUS: Record<string, string> = { placed: "Not accepted yet", paid: "Not accepted yet", ready: "Ready", packed: "Packed", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" };
const TRIP_STATUS: Record<StaffTrip["status"], string> = {
  offered: "Waiting for a rider to accept",
  accepted: "Rider going to the shop",
  picked_up: "Rider has the order",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
const BY: Record<NonNullable<StaffTrip["cancel"]>["by"], string> = { rider: "the rider", shop: "the shop", system: "Ruxstar automatically", staff: "the Ruxstar team" };

export const orderStatusText = (status: string) => ORDER_STATUS[status] ?? status.replace(/_/g, " ");
export const tripStatusText = (trip: StaffTrip | null) => (trip ? TRIP_STATUS[trip.status] : "No rider sent yet");
export const carrierText = (trip: StaffTrip) => (trip.carrier === "partner" ? "Ruxstar partner" : "Shop's team");
/** Who had the trip: "Ruxstar partner · Asha". */
export const tripWho = (trip: StaffTrip) => [carrierText(trip), trip.rider].filter(Boolean).join(" · ");
/** "Cancelled by the rider: Tyre puncture", or null while it wasn't. */
export const cancelText = (trip: StaffTrip) => (trip.cancel ? `Cancelled by ${BY[trip.cancel.by]}: ${trip.cancel.reason}` : null);
/** The trip, or the courier company that has it. */
export const wayText = (d: Pick<StaffDelivery, "trip" | "courier">) => (d.courier ? `${d.courier.name} · ${d.courier.reference}` : tripStatusText(d.trip));
export const LATE_TEXT = "Waiting over an hour";
export const courierHasIt = (d: Pick<StaffDelivery, "courier" | "orderStatus">) => !!d.courier && d.orderStatus === "out_for_delivery";
/** What is wrong with the courier details typed, or null. The same rules as the server's. */
export function slipProblem(slip: { name: string; reference: string; trackingUrl: string }): string | null {
  if (slip.name.trim().length < 2) return "Type the courier company’s name.";
  if (!/^[A-Za-z0-9-]{4,40}$/.test(slip.reference.trim())) return "Type the tracking number: 4 to 40 letters, digits or hyphens.";
  if (slip.trackingUrl.trim() && !/^https:\/\/\S+$/.test(slip.trackingUrl.trim())) return "The tracking link must start with https://";
  return null;
}
/** Only before the rider has the parcel. */
export const canStop = (trip: StaffTrip | null) => trip?.status === "offered" || trip?.status === "accepted";
export const triesText = (left: number) => `${left} of 3 Ruxstar partner tries left`;
export const deliveryLine = (d: Pick<StaffDelivery, "kind" | "business" | "to">) => [KIND_LABEL[d.kind], d.business.name, d.to].filter(Boolean).join(" · ");

/** Parcels Shiprocket charged differently from what the shop paid. */
export const CHARGES_TAB = { value: "charges", label: "Charges" } as const;
export const NO_CHARGES = "Nothing to check. A parcel shows here when Shiprocket charges more or less than the shop paid, or a courier shows no proof of delivery.";
export const chargeLine = (c: Pick<CourierCharge, "courier" | "reference" | "business">) => [c.business, c.courier, c.reference].join(" · ");
export const NO_PROOF = "Delivered, but the courier has shown no photo or code yet.";
export const chargeText = (c: Pick<CourierCharge, "taken" | "charged" | "noProof">) =>
  [
    c.charged !== c.taken && `The shop paid ${money(c.taken)}. Shiprocket charged ${money(c.charged)}, ${money(Math.abs(c.charged - c.taken))} ${c.charged > c.taken ? "more" : "less"}.`,
    c.noProof && `${NO_PROOF} Ask the customer if it arrived.`,
  ]
    .filter(Boolean)
    .join(" ");
/** How the courier shows it was handed over. */
export const proofText = (how: "photo" | "code" | "none") => (how === "photo" ? "The courier’s photo" : how === "code" ? "The customer gave their code" : NO_PROOF);

/** Comparing couriers. The same words in the website and the app. */
export const PRICES_NOTE = "Prices are from Shiprocket right now. Nothing is booked until you press Book.";
export const offerTags = (o: Pick<CourierOffer, "best" | "cheapest" | "fastest">) => [o.best && "Recommended", o.cheapest && "Cheapest", o.fastest && "Fastest"].filter((t): t is string => !!t);
/** "About 2 days · ₹40 more if it comes back", with what else to know about it. */
export function offerLine(o: Pick<CourierOffer, "hours" | "returnCharge" | "history" | "affordable">): string {
  const days = o.hours === null ? 0 : Math.max(1, Math.ceil(o.hours / 24));
  return [
    days ? `About ${days} ${days === 1 ? "day" : "days"}` : "No arrival time given",
    o.returnCharge > 0 && `${money(o.returnCharge)} more if it comes back`,
    !o.history && "Little history, so less certain",
    !o.affordable && "More than the shop’s share",
  ].filter(Boolean).join(" · ");
}
export const bookText = (o: Pick<CourierOffer, "name" | "charge">) => `Book ${o.name} for ${money(o.charge)}`;

/** Couriers that get no new parcels, as one line to type: "Delhivery, Blue Dart in Pune". */
type Paused = { courier: string; area: string | null };
export const PAUSED_LABEL = "Paused couriers";
export const PAUSED_HINT = "Courier names, separated by commas. They get no new parcels; the ones they have go on. Add “in” and a city or pincode to pause one only there: Delhivery, Blue Dart in Pune.";
export const pausedLine = (list: Paused[]) => list.map((p) => (p.area ? `${p.courier} in ${p.area.replace(/(^|\s)\S/g, (c) => c.toUpperCase())}` : p.courier)).join(", ");
export const readPaused = (line: string): Paused[] =>
  line
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const cut = part.toLowerCase().lastIndexOf(" in ");
      return cut < 0 ? { courier: part, area: null } : { courier: part.slice(0, cut).trim(), area: part.slice(cut + 4).trim().toLowerCase() };
    });
/** The same rules as the server's. */
export const pausedProblem = (list: Paused[]) =>
  list.some((p) => p.courier.length < 3 || p.courier.length > 60 || (p.area !== null && (p.area.length < 2 || p.area.length > 60 || (/^\d/.test(p.area) && !/^[1-9]\d{5}$/.test(p.area)))))
    ? "Enter courier names, with a city or 6-digit pincode after “in”"
    : undefined;

/** Claims against a courier company. Ruxstar's record only. */
export const CLAIM_KIND: Record<CourierClaim["kind"], string> = { lost: "Lost parcel", damaged: "Damaged parcel" };
export const CLAIM_NOTE = "A record of what Ruxstar asked the courier to pay. The customer’s own refund never waits for it.";
export const claimTitle = (c: CourierClaim) => `${CLAIM_KIND[c.kind]} · ${c.status === "open" ? "Open" : c.status === "paid" ? `Paid ${money(c.amount ?? 0)}` : "Refused"}`;
export const claimLine = (c: CourierClaim) => [`${c.courier} · ${c.reference}`, `${c.by}: ${c.note}`, c.closed && `${c.closed.by}: ${c.closed.note}`].filter(Boolean).join("\n");
export const ratingText = (r: { stars: number; text: string | null }) => [`${r.stars} of 5`, r.text].filter(Boolean).join(" · ");

/** How riders, couriers and shops did. */
export const REPORT_TAB = { value: "report", label: "Report" } as const;
export const REPORT_DAYS = [7, 30, 90] as const;
export const NO_REPORT = "No deliveries in these days.";
export const REPORT_NOTE = "Each order counts once, under whoever had it last. Trips cancelled before that count as failed tries.";
export const CAPPED_NOTE = "There are too many orders to read, so only the newest are counted.";
const WAY: Record<Exclude<ReportLine["way"], "courier">, string> = { shop: "Shop, by itself", team: "Shop’s own delivery person", partner: "Ruxstar partners" };
export const reportTitle = (l: Pick<ReportLine, "way" | "courier" | "automatic">) => `${l.way === "courier" ? (l.courier ?? "Courier") : WAY[l.way]} · ${l.automatic ? "Automatic" : "Manual"}`;
export const minutesText = (minutes: number | null) =>
  minutes === null ? "Not known" : minutes < 60 ? `${minutes} min` : minutes < 1440 ? `${Math.round(minutes / 6) / 10} hours` : `${Math.round(minutes / 144) / 10} days`;
/** Of the orders that are over: delivered against cancelled or back at the shop. */
export const successText = (l: Pick<ReportLine, "delivered" | "other">) => (l.delivered + l.other ? `${Math.round((l.delivered / (l.delivered + l.other)) * 100)}%` : "Not known");
export const reportFacts = (l: ReportLine): [string, string][] => [
  ["Orders", String(l.orders)],
  ["Delivered", String(l.delivered)],
  ["On the way", String(l.moving)],
  ["Not delivered", String(l.other)],
  ["Success rate", successText(l)],
  ["Failed tries", String(l.failures)],
  ["Came back to the shop", String(l.returns)],
  ["Time to find someone", l.way === "shop" ? "Not needed" : minutesText(l.assignMinutes)],
  ["Time to deliver", minutesText(l.deliveryMinutes)],
  ["Cost", money(l.cost)],
  ["Customer rating", l.stars === null ? "None yet" : `${l.stars} of 5 (${l.ratings})`],
];
