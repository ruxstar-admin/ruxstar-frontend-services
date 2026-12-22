import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GymMembershipsScreen } from "./screen";

type Props = { searchParams: Promise<{ tab?: string; order?: string }> };

export const metadata: Metadata = { title: "Your gym memberships · Ruxstar", robots: { index: false } };

/** `?tab=past` opens on past memberships. Cashfree sends the customer back here with `?order=<id>`. */
export default async function GymMembershipsPage({ searchParams }: Props) {
  const { tab, order } = await searchParams;
  if (order && /^[a-f\d]{24}$/i.test(order)) redirect(`/gym-memberships/${order}?fresh=1`);
  return <GymMembershipsScreen initialTab={tab === "past" ? "past" : "current"} />;
}
