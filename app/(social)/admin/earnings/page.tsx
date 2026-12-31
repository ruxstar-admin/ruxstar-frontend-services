import type { Metadata } from "next";
import { EarningsScreen } from "./screen";

export const metadata: Metadata = { title: "Earnings · Ruxstar console", robots: { index: false } };

export default function EarningsPage() {
  return <EarningsScreen />;
}
