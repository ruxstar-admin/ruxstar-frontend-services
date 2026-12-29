import type { CourierCharge, CourierOffer, DeliveryKind, StaffDelivery, StaffTrip } from "./api/admin";
import { money } from "./api/shops";

export const DELIVERY_TABS = [
  { value: "new", label: "New" },
  { value: "waiting", label: "Waiting" },
  { value: "stopped", label: "Stopped" },
  { value: "moving", label: "On the way" },
] as const;
export type DeliveryTab = (typeof DELIVERY_TABS)[number]["value"];

export const NO_DELIVERIES: Record<DeliveryTab, string> = {
  new: "No orders waiting for a shop to accept.",
  stopped: "No stopped deliveries.",
  waiting: "No orders waiting for a rider.",
  moving: "No deliveries on the way.",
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
