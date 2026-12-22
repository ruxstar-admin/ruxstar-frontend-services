import type { Metadata } from "next";
import { HallDeskBookingScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Hall booking · Ruxstar", robots: { index: false } };

export default async function HallDeskBookingPage({ params }: Props) {
  const { id } = await params;
  return <HallDeskBookingScreen id={id} />;
}
