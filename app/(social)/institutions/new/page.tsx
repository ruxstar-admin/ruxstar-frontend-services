import type { Metadata } from "next";
import { InstitutionForm } from "@/components/institutions/InstitutionForm";

export const metadata: Metadata = { title: "Register an institution · Ruxstar", robots: { index: false } };

export default function NewInstitutionPage() {
  return <InstitutionForm />;
}
