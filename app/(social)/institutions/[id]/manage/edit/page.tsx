import type { Metadata } from "next";
import { InstitutionForm } from "@/components/institutions/InstitutionForm";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Edit institution · Ruxstar", robots: { index: false } };

export default async function EditInstitutionPage({ params }: Props) {
  const { id } = await params;
  return <InstitutionForm key={id} id={id} />;
}
