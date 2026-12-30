import { signedIn } from "./account";
import { api, unwrap } from "./client";
import type { paths } from "./schema";
import type { Page } from "./social";

export type Payment = paths["/v1/account/payments"]["get"]["responses"][200]["content"]["application/json"]["data"][number];
export type PaymentStatus = Payment["status"];

/** What you paid for orders and bookings of every kind, newest first. */
export const myPayments = async (cursor?: string): Promise<Page<Payment>> => {
  const envelope = await signedIn(() => unwrap(api.GET("/v1/account/payments", { params: { query: { cursor, scope: "all" } } })));
  return { items: envelope.data, nextCursor: envelope.meta.nextCursor ?? null };
};

/** One payment. It has the same ID as the order it paid for. */
export const myPayment = async (id: string): Promise<Payment> =>
  (await signedIn(() => unwrap(api.GET("/v1/account/payments/{id}", { params: { path: { id } } })))).data;

export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: "success" | "warning" | "neutral" | "solid" }> = {
  paid: { label: "Paid", tone: "success" },
  refund_pending: { label: "Refund on its way", tone: "warning" },
  part_refunded: { label: "Part refunded", tone: "solid" },
  refunded: { label: "Refunded", tone: "neutral" },
};

const METHOD: Record<string, string> = {
  upi: "UPI",
  credit_card: "Credit card",
  debit_card: "Debit card",
  net_banking: "Net banking",
  wallet: "Wallet",
  pay_later: "Pay later",
  cardless_emi: "EMI",
};

/** "net_banking" → "Net banking"; ones we don't know read as they came. Same as the app. */
export const methodLabel = (method: string) => METHOD[method] ?? method.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

/** Where one refund is: "Refunded", "On its way · expected by 6 Jan" or "Late · expected by 6 Jan". Same as the app. */
export function refundLine(r: Payment["refunds"][number]): string {
  if (r.status === "done") return "Refunded. Banks take up to 7 days to show it.";
  if (!r.expectedBy) return "On its way";
  return `${r.late ? "Late" : "On its way"} · expected by ${day.format(new Date(r.expectedBy))}`;
}
