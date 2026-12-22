import type { Metadata } from "next";
import type { BusinessModule } from "@/lib/api/shops";
import { DiscoverScreen } from "./screen";

type Props = { searchParams: Promise<{ category?: string }> };

export const metadata: Metadata = {
  title: "Discover local businesses · Ruxstar",
  description:
    "Browse events, courses, sports grounds, PGs and hostels, local shops, freelancers, salons, clinics and function halls in Hyderabad. No account needed to look.",
  alternates: { canonical: "/discover" },
};

const CATEGORIES: readonly BusinessModule[] = ["pod", "events", "coaching", "turf", "stays", "shop", "gigs", "salon", "clinic", "halls"];

/**
 * `?category=pod`, `events`, `coaching`, `turf`, `stays`, `shop`, `gigs`, `salon`, `clinic` or `halls` opens straight on that
 * category, for links from tickets, classes, bookings, stays, orders, appointments and their pages.
 */
export default async function DiscoverPage({ searchParams }: Props) {
  const { category } = await searchParams;
  return <DiscoverScreen initialCategory={CATEGORIES.find((c) => c === category) ?? null} />;
}
