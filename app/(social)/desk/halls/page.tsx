import type { Metadata } from "next";
import { DeskVenuesScreen } from "./screen";

export const metadata: Metadata = { title: "Function halls · Ruxstar", robots: { index: false } };

export default function DeskVenuesPage() {
  return <DeskVenuesScreen />;
}
