import type { Metadata } from "next";
import { loadCommunity, tabMetadata } from "../load";
import { CommunityAnnouncementsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return tabMetadata((await params).id, "Announcements");
}

export default async function CommunityAnnouncementsPage({ params }: Props) {
  const { id } = await params;
  return <CommunityAnnouncementsScreen key={id} id={id} initial={await loadCommunity(id)} />;
}
