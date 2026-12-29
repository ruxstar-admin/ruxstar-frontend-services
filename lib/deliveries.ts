import type { DeliveryKind, StaffDelivery, StaffTrip } from "./api/admin";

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
