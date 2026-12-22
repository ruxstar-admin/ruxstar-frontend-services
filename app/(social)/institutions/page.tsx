import type { Metadata } from "next";
import { FindInstitutionsScreen } from "./screen";

export const metadata: Metadata = {
  title: "Institutions · Ruxstar",
  description: "Colleges, schools and coaching institutes on Ruxstar: find yours, join it and get into its clubs.",
};

export default function InstitutionsPage() {
  return <FindInstitutionsScreen />;
}
