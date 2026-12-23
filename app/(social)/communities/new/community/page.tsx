import type { Metadata } from "next";
import { CommunityForm } from "@/components/communities/CommunityForm";

export const metadata: Metadata = { title: "Start a community · Ruxstar", robots: { index: false } };

export default function NewGeneralCommunityPage() {
  return <CommunityForm />;
}
