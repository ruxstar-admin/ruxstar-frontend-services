import type { Metadata } from "next";
import { InstitutionsScreen } from "./screen";

export const metadata: Metadata = { title: "Institutions · Ruxstar console", robots: { index: false } };

export default function InstitutionsPage() {
  return <InstitutionsScreen />;
}
