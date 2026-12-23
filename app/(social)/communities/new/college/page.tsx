import type { Metadata } from "next";
import { InstitutionForm } from "@/components/institutions/InstitutionForm";

export const metadata: Metadata = { title: "Add a college or institution · Ruxstar", robots: { index: false } };

export default function NewCollegeCommunityPage() {
  return <InstitutionForm />;
}
