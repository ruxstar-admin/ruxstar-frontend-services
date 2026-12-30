import type { Metadata } from "next";
import { InterestsScreen } from "./screen";

export const metadata: Metadata = { title: "Your interests · Ruxstar", robots: { index: false } };

export default function InterestsPage() {
  return <InterestsScreen />;
}
