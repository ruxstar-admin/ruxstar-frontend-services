import type { Metadata } from "next";
import { cache } from "react";
import { fetchPublicInstitution } from "@/lib/api/institutions";
import { cardLine } from "@/lib/institutions";
import { InstitutionScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

/** Shared by the page and its metadata, so a visit makes one API call. */
const load = cache(fetchPublicInstitution);

const excerpt = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const institution = await load((await params).id);
  if (!institution) return { title: "Institution · Ruxstar", robots: { index: false } };
  const title = `${institution.name} · Ruxstar`;
  const description = institution.about ? excerpt(institution.about, 160) : `${institution.name}, ${cardLine(institution)}, on Ruxstar.`;
  const image = institution.cover ?? institution.logo;
  return {
    title,
    description,
    alternates: { canonical: `/institutions/${institution.id}` },
    openGraph: { type: "website", siteName: "Ruxstar", url: `/institutions/${institution.id}`, title, description, ...(image ? { images: [image.url] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title, description },
  };
}

/** A page waiting for Ruxstar or on hold isn't public; its representatives see it once the browser loads it signed in. */
export default async function InstitutionPage({ params }: Props) {
  const { id } = await params;
  return <InstitutionScreen key={id} id={id} initial={await load(id)} />;
}
