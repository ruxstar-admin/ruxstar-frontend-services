import type { Metadata } from "next";
import { ShareRulesScreen } from "./screen";

export const metadata: Metadata = { title: "Share rules · Ruxstar console", robots: { index: false } };

export default function ShareRulesPage() {
  return <ShareRulesScreen />;
}
