import type { Metadata } from "next";
import { HallBookingScreen } from "./screen";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ fresh?: string }> };

export const metadata: Metadata = { title: "Your hall booking · Ruxstar", robots: { index: false } };

/** `?fresh=1` after booking or paying shows the confirmation at the top. */
export default async function HallBookingPage({ params, searchParams }: Props) {
  const [{ id }, { fresh }] = await Promise.all([params, searchParams]);
  return <HallBookingScreen id={id} fresh={fresh === "1"} />;
}
