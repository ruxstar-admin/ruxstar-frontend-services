import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HallBookingsScreen } from "./screen";

type Props = { searchParams: Promise<{ tab?: string; order?: string }> };

export const metadata: Metadata = { title: "Your hall bookings · Ruxstar", robots: { index: false } };

/** `?tab=past` or `?tab=visits` opens on that list. Cashfree sends the customer back here with `?order=<id>`. */
export default async function HallBookingsPage({ searchParams }: Props) {
  const { tab, order } = await searchParams;
  if (order && /^[a-f\d]{24}$/i.test(order)) redirect(`/hall-bookings/${order}?fresh=1`);
  return <HallBookingsScreen initialTab={tab === "past" || tab === "visits" ? tab : "current"} />;
}
