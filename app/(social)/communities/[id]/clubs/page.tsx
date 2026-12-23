import type { Metadata } from "next";
import { loadCommunity, tabMetadata } from "../load";
import { CommunityClubsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return tabMetadata((await params).id, "Clubs");
}

export default async function CommunityClubsPage({ params }: Props) {
  const { id } = await params;
  return <CommunityClubsScreen key={id} id={id} initial={await loadCommunity(id)} />;
}
