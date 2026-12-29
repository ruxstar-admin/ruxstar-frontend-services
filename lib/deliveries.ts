import type { DeliveryKind, StaffDelivery, StaffTrip } from "./api/admin";

export const DELIVERY_TABS = [
  { value: "stopped", label: "Stopped" },
  { value: "waiting", label: "Waiting" },
  { value: "moving", label: "On the way" },
] as const;
export type DeliveryTab = (typeof DELIVERY_TABS)[number]["value"];

export const NO_DELIVERIES: Record<DeliveryTab, string> = {
  stopped: "No stopped deliveries.",
  waiting: "No orders waiting for a rider.",
  moving: "No deliveries on the way.",
};

export const KIND_LABEL: Record<DeliveryKind, string> = { print: "Print", shop: "Shop", grocery: "Grocery" };
const ORDER_STATUS: Record<string, string> = { ready: "Ready", packed: "Packed", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" };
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
/** Only before the rider has the parcel. */
export const canStop = (trip: StaffTrip | null) => trip?.status === "offered" || trip?.status === "accepted";
export const triesText = (left: number) => `${left} of 3 Ruxstar partner tries left`;
export const deliveryLine = (d: Pick<StaffDelivery, "kind" | "business" | "to">) => [KIND_LABEL[d.kind], d.business.name, d.to].filter(Boolean).join(" · ");
