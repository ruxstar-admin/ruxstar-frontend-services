import type { Metadata } from "next";
import { CommunityForm } from "@/components/communities/CommunityForm";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Edit community · Ruxstar", robots: { index: false } };

export default async function EditCommunityPage({ params }: Props) {
  return <CommunityForm id={(await params).id} />;
}
