import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { fetchPublicInstitution } from "@/lib/api/institutions";
import { InstitutionScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Institution · Ruxstar", robots: { index: false } };

/**
 * A verified institution is its college community now, so this moves on to it. What stays here is the page waiting for
 * Ruxstar (or turned down), which only its representatives see once the browser loads it signed in.
 */
export default async function InstitutionPage({ params }: Props) {
  const { id } = await params;
  const institution = await fetchPublicInstitution(id);
  if (institution?.communityId) redirect(`/communities/${institution.communityId}`);
  return <InstitutionScreen key={id} id={id} initial={institution} />;
}
