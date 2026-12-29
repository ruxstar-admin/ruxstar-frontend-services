import type { Metadata } from "next";
import { RefundsScreen } from "./screen";

export const metadata: Metadata = { title: "Refunds · Ruxstar console", robots: { index: false } };

export default function RefundsPage() {
  return <RefundsScreen />;
}
