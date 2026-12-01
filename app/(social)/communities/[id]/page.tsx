import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { fetchPublicCommunity } from "@/lib/api/communities";
import { CommunityScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

/** Shared by the page and its metadata, so a visit makes one API call. */
const load = cache(fetchPublicCommunity);

const excerpt = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const community = await load((await params).id);
  if (!community) return { title: "Community not found · Ruxstar", robots: { index: false } };
  const title = `${community.name} · Ruxstar`;
  const description = community.about ? excerpt(community.about, 160) : `${community.name}, a public community on Ruxstar.`;
  return {
    title,
    description,
    alternates: { canonical: `/communities/${community.id}` },
    openGraph: { type: "website", siteName: "Ruxstar", url: `/communities/${community.id}`, title, description },
    twitter: { card: "summary", title, description },
  };
}

export default async function CommunityPage({ params }: Props) {
  const community = await load((await params).id);
  if (!community) notFound();
  return <CommunityScreen initial={community} />;
}
