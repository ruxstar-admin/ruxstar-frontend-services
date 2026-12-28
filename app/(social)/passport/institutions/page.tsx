import type { Metadata } from "next";
import { CollegesScreen } from "./screen";

export const metadata: Metadata = { title: "Manage institutions · Ruxstar", robots: { index: false } };

export default function CollegesPage() {
  return <CollegesScreen />;
}
