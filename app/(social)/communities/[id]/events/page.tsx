import type { Metadata } from "next";
import { loadCommunity, tabMetadata } from "../load";
import { CommunityEventsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return tabMetadata((await params).id, "Events");
}

export default async function CommunityEventsPage({ params }: Props) {
  const { id } = await params;
  return <CommunityEventsScreen key={id} id={id} initial={await loadCommunity(id)} />;
}
