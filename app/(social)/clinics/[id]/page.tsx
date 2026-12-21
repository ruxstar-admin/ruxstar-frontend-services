import type { Metadata } from "next";
import { cache } from "react";
import { PlaceScreen } from "@/components/appointments/PlaceScreen";
import { fetchPublicPlace } from "@/lib/api/appointments";
import { fetchListingReviews } from "@/lib/api/reviews";
import { placeMetadata } from "@/lib/appointments";

type Props = { params: Promise<{ id: string }> };

/** The clinic is the same for everyone, so the page is cached; free times load on the booking page. */
export const revalidate = 60;

/** None at build time: each clinic page is made on its first visit, then cached for `revalidate` seconds. */
export async function generateStaticParams(): Promise<{ id: string }[]> {
  return [];
}

/** Reviews that arrive with the page; "Show more reviews" loads the rest in the browser. */
const FIRST_REVIEWS = 5;

/** Shared by the page and its metadata, so a visit makes one API call. */
const load = cache((id: string) => fetchPublicPlace("clinic", id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return placeMetadata("clinic", await load((await params).id));
}

export default async function ClinicPage({ params }: Props) {
  const { id } = await params;
  const [place, reviews] = await Promise.all([load(id), fetchListingReviews("clinic", id, FIRST_REVIEWS)]);
  return <PlaceScreen module="clinic" id={id} initial={place} reviews={place ? reviews : null} />;
}
