import type { Metadata } from "next";
import { JoinScreen } from "@/components/gym/JoinScreen";
import { isDay, isPlanKind } from "@/lib/gym";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ plan?: string; start?: string }> };

export const metadata: Metadata = { title: "Join a gym · Ruxstar", robots: { index: false } };

/** `?plan=` picks the plan and `?start=YYYY-MM-DD` the start date, for links from the gym page, renewals and back from sign-in. */
export default async function JoinGymPage({ params, searchParams }: Props) {
  const [{ id }, { plan, start }] = await Promise.all([params, searchParams]);
  return <JoinScreen id={id} plan={isPlanKind(plan) ? plan : undefined} start={isDay(start) ? start : undefined} />;
}
