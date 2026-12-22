import type { Metadata } from "next";
import { ConsoleVenuesScreen } from "@/components/halls/ConsoleVenues";

export const metadata: Metadata = { title: "Function halls · Ruxstar console", robots: { index: false } };

export default function HallsPage() {
  return <ConsoleVenuesScreen />;
}
