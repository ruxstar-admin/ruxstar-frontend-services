import type { EarningsRow } from "@/lib/api/admin";

/** The console's Earnings page. The app has the same words. */

/** "2.36" as hundredths of a percent, or null when it isn't a rate from 0 to 10. */
export function rateBps(text: string): number | null {
  const value = text.trim().replace(/%$/, "").trim();
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(value)) return null;
  const bps = Math.round(Number(value) * 100);
  return bps <= 1000 ? bps : null;
}
export const ratePercent = (bps: number) => `${bps / 100}%`;

type Sums = Pick<EarningsRow, "paid" | "refunded" | "vendor" | "rider" | "courier" | "deposit" | "ruxstar" | "college" | "gatewayFee" | "contribution">;

/** Where the customer's money went, top to bottom. Lines that are nothing are left out, except the ones that always matter. */
export function earningLines(e: Sums): { label: string; amount: number; total?: boolean }[] {
  const lines = [
    { label: "Customer paid", amount: e.paid, always: true },
    { label: "Refunded", amount: -e.refunded },
    { label: "Vendor's share", amount: -e.vendor, always: true },
    { label: "Delivery partner", amount: -e.rider },
    { label: "Courier", amount: -e.courier },
    { label: "Deposit held", amount: -e.deposit },
    { label: "Ruxstar's commission and fees", amount: e.ruxstar, always: true, total: true },
    { label: "College's share", amount: -e.college },
    { label: "Cashfree fee (estimated)", amount: -(e.gatewayFee ?? 0) },
    { label: "Ruxstar earns", amount: e.contribution, always: true, total: true },
  ];
  return lines.filter((l) => l.always || l.amount !== 0).map(({ label, amount, total }) => ({ label, amount: amount || 0, ...(total ? { total } : {}) }));
}
