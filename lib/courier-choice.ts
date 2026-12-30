import type { Order, Quote } from "./api/orders";
import { money } from "./api/shops";

/** Picking a courier company at checkout. The same words as the app's. */
export type CourierChoice = NonNullable<Quote["couriers"]>[number];

export const CHOOSE_DELIVERY = "Choose delivery";
export const CHOOSE_NOTE = "The price is your delivery charge. Dates are estimates: they count from today and include printing.";
const dayText = (due: string) => new Date(`${due}T00:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
export const arrivalText = (due: string | null) => (due ? `Arrives around ${dayText(due)}` : "The courier gives no arrival date");

/** While the order is being made: which courier the customer picked. Null once a courier has it, or when they didn't pick one. */
export function pickedText(order: Pick<Order, "pickedCourier" | "courier" | "status" | "readyMoved">, forShop: boolean): string | null {
  const picked = order.pickedCourier;
  if (!picked || order.courier || !["placed", "accepted", "printing", "ready"].includes(order.status)) return null;
  if (forShop) return `The customer chose ${picked.name} and paid ${money(picked.charge)} for it. It is booked when you mark the order ready.`;
  // A shop that needed longer made the first estimate wrong.
  return picked.due && !order.readyMoved ? `Coming by ${picked.name}. ${arrivalText(picked.due)}.` : `Coming by ${picked.name}.`;
}
