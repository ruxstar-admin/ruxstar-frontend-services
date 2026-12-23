import type { Metadata } from "next";
import { loadCommunity, tabMetadata } from "../load";
import { CommunityMembersScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return tabMetadata((await params).id, "Members");
}

export default async function CommunityMembersPage({ params }: Props) {
  const { id } = await params;
  return <CommunityMembersScreen key={id} id={id} initial={await loadCommunity(id)} />;
}
