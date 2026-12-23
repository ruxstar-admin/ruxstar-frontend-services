import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadCommunity as load } from "./load";
import { CommunityScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

const excerpt = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const community = await load((await params).id);
  if (!community) return { title: "Community not found · Ruxstar", robots: { index: false } };
  const title = `${community.name} · Ruxstar`;
  const description = community.about
    ? excerpt(community.about, 160)
    : community.college
      ? `${community.name}, a ${community.college.city} college community on Ruxstar.`
      : `${community.name}, a public community on Ruxstar.`;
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
