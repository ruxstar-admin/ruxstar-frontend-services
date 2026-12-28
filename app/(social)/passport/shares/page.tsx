import type { Metadata } from "next";
import { SharesScreen } from "./screen";

export const metadata: Metadata = { title: "Temporary links · Ruxstar", robots: { index: false } };

export default function SharesPage() {
  return <SharesScreen />;
}
