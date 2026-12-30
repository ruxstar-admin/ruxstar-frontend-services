import type { Metadata } from "next";
import { ConsoleDepositsScreen } from "@/components/halls/ConsoleDeposits";

export const metadata: Metadata = { title: "Hall deposits · Ruxstar console", robots: { index: false } };

export default function HallDepositsPage() {
  return <ConsoleDepositsScreen />;
}
