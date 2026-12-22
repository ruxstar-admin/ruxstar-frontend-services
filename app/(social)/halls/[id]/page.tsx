import type { Metadata } from "next";
import { cache } from "react";
import { VenueScreen } from "@/components/halls/VenueScreen";
import { fetchPublicVenue } from "@/lib/api/halls";
import { fetchListingReviews } from "@/lib/api/reviews";
import { venueMetadata } from "@/lib/halls";

type Props = { params: Promise<{ id: string }> };

/** The venue is the same for everyone, so the page is cached; free dates load in the browser. */
export const revalidate = 60;

/** None at build time: each venue page is made on its first visit, then cached for `revalidate` seconds. */
export async function generateStaticParams(): Promise<{ id: string }[]> {
  return [];
}

/** Reviews that arrive with the page; "Show more reviews" loads the rest in the browser. */
const FIRST_REVIEWS = 5;

/** Shared by the page and its metadata, so a visit makes one API call. */
const load = cache((id: string) => fetchPublicVenue(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return venueMetadata(await load((await params).id));
}

export default async function VenuePage({ params }: Props) {
  const { id } = await params;
  const [venue, reviews] = await Promise.all([load(id), fetchListingReviews("halls", id, FIRST_REVIEWS)]);
  return <VenueScreen id={id} initial={venue} reviews={venue ? reviews : null} />;
}
