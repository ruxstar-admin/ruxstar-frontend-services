import type { Metadata } from "next";
import { InstitutionRepsScreen } from "./screen";

export const metadata: Metadata = { title: "Institution representatives · Ruxstar console", robots: { index: false } };

export default function InstitutionRepsPage() {
  return <InstitutionRepsScreen />;
}
