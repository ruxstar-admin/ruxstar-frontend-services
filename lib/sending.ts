import type { Parcel, ShopOrder } from "./api/orders";
import { money } from "./api/shops";

/** How a shop on Automatic has its orders sent. The same words and limits as the app's. */
export type { Parcel };
export type Sending = NonNullable<ShopOrder["sending"]>;

export type ParcelText = Record<keyof Parcel, string>;
export const NO_PARCEL: ParcelText = { grams: "", length: "", breadth: "", height: "" };
export const PARCEL_ASK = "Weigh and measure the packed parcel. Couriers charge by this, so please be exact.";
/** What is wrong with the weight and size typed, or null. The same limits as the server's. */
export function parcelProblem(text: ParcelText): string | null {
  const whole = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v) : NaN);
  if (!(whole(text.grams) >= 50 && whole(text.grams) <= 30_000)) return "Type the weight in grams, from 50 to 30000.";
  if (![text.length, text.breadth, text.height].every((v) => whole(v) >= 1 && whole(v) <= 150)) return "Type the length, width and height in whole cm, from 1 to 150.";
  return null;
}
export const parcelOf = (text: ParcelText): Parcel => ({ grams: Number(text.grams), length: Number(text.length), breadth: Number(text.breadth), height: Number(text.height) });

export const WHO_DELIVERS = "Who delivers your orders";
export const SELF_STAFF = { title: "Self staff", line: "Your own people deliver every order. Nothing is charged." };
export const automaticText = (grocery: boolean) => ({
  title: "Automatic",
  line: grocery
    ? "When an order is packed, whoever is ready takes it: your own delivery person, then a Ruxstar partner."
    : "When an order is ready, whoever is free takes it: your own delivery person, then a Ruxstar partner, then a courier company.",
});
export const automaticNote = (grocery: boolean) => `What a Ruxstar partner${grocery ? "" : " or courier"} charges comes out of your share of the order. If nobody can take it, you deliver it or Ruxstar arranges it.`;

const ASKING = { team: "Asking the shop's delivery person.", partner: "Offered to Ruxstar partners nearby.", courier: "Booking a courier." };
/** How automatic delivery is getting on, in a heading and a line. */
export function sendingText(s: Sending): { title: string; line: string } {
  if (s.state === "stuck") return { title: "Nobody could take it automatically", line: `${s.why ?? ""} Send it another way, or wait for Ruxstar to arrange it.`.trim() };
  if (s.state === "returning") return { title: `${s.courier?.name ?? "The courier"} is bringing it back`, line: "They couldn't deliver it. Ruxstar is looking into it." };
  if (s.state === "courier" && s.courier) {
    const cost = `${money(s.courier.charge)} of the shop's share pays for it.`;
    return s.courier.canCancel
      ? { title: `${s.courier.name} will collect it`, line: `${s.courier.labelUrl ? "Print the label and stick it on the parcel." : "The label to print will be here in a few minutes."} ${cost}` }
      : { title: `${s.courier.name} has it`, line: [s.courier.status, cost].filter(Boolean).join(". ") };
  }
  return { title: "Finding someone to deliver it", line: s.turn ? ASKING[s.turn] : "This takes a few minutes." };
}

/** The courier"s own news: the day it expects to come, and a delivery attempt that failed. Null when it gives none. The same words in the website and the app. */
export const dueText = (due: string | null | undefined) =>
  due ? `Expected by ${new Date(`${due}T00:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}` : null;
export const failedText = (failed: { attempt: number; reason: string | null } | null | undefined) =>
  failed ? `Delivery attempt ${failed.attempt} failed${failed.reason ? `: ${failed.reason}` : ""}` : null;
