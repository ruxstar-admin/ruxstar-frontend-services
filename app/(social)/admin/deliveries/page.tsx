import type { Metadata } from "next";
import { DeliveriesScreen } from "./screen";

export const metadata: Metadata = { title: "Deliveries · Ruxstar console", robots: { index: false } };

export default function DeliveriesPage() {
  return <DeliveriesScreen />;
}
