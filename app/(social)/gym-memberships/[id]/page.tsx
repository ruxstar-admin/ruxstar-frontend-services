import type { Metadata } from "next";
import { GymMembershipScreen } from "./screen";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ fresh?: string }> };

export const metadata: Metadata = { title: "Your gym membership · Ruxstar", robots: { index: false } };

/** `?fresh=1` after joining or paying shows the confirmation at the top. */
export default async function GymMembershipPage({ params, searchParams }: Props) {
  const [{ id }, { fresh }] = await Promise.all([params, searchParams]);
  return <GymMembershipScreen id={id} fresh={fresh === "1"} />;
}
