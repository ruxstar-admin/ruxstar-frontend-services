import type { Metadata } from "next";
import { InstitutionForm } from "@/components/institutions/InstitutionForm";
import { institutionOf } from "../institution";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Edit college · Ruxstar", robots: { index: false } };

export default async function EditCollegePage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <InstitutionForm key={institutionId} id={institutionId} />;
}