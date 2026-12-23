import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CommunityForm } from "@/components/communities/CommunityForm";
import { loadCommunity } from "../load";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Edit community · Ruxstar", robots: { index: false } };

/** A college is edited through its institution, which Ruxstar checks. */
export default async function EditCommunityPage({ params }: Props) {
  const { id } = await params;
  const community = await loadCommunity(id);
  if (community?.kind === "college") redirect(`/communities/${id}/manage/edit`);
  return <CommunityForm id={id} />;
}
