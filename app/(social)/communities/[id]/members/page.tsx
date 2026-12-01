import type { Metadata } from "next";
import { CommunityMembersScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Members · Ruxstar", robots: { index: false } };

export default async function CommunityMembersPage({ params }: Props) {
  return <CommunityMembersScreen id={(await params).id} />;
}
