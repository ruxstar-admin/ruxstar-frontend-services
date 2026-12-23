import type { Metadata } from "next";
import { loadCommunity, tabMetadata } from "../load";
import { CommunityAboutScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return tabMetadata((await params).id, "About");
}

export default async function CommunityAboutPage({ params }: Props) {
  const { id } = await params;
  return <CommunityAboutScreen key={id} id={id} initial={await loadCommunity(id)} />;
}
