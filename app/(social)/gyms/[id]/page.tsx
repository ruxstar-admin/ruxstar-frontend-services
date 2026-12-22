import type { Metadata } from "next";
import { cache } from "react";
import { GymScreen } from "@/components/gym/GymScreen";
import { fetchPublicGym } from "@/lib/api/gym";
import { fetchListingReviews } from "@/lib/api/reviews";
import { gymMetadata } from "@/lib/gym";

type Props = { params: Promise<{ id: string }> };

/** The gym is the same for everyone, so the page is cached. */
export const revalidate = 60;

/** None at build time: each gym page is made on its first visit, then cached for `revalidate` seconds. */
export async function generateStaticParams(): Promise<{ id: string }[]> {
  return [];
}

/** Reviews that arrive with the page; "Show more reviews" loads the rest in the browser. */
const FIRST_REVIEWS = 5;

/** Shared by the page and its metadata, so a visit makes one API call. */
const load = cache((id: string) => fetchPublicGym(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return gymMetadata(await load((await params).id));
}

export default async function GymPage({ params }: Props) {
  const { id } = await params;
  const [gym, reviews] = await Promise.all([load(id), fetchListingReviews("gym", id, FIRST_REVIEWS)]);
  return <GymScreen id={id} initial={gym} reviews={gym ? reviews : null} />;
}
