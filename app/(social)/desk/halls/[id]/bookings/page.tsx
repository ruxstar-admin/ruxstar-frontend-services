import type { Metadata } from "next";
import { HallDeskBookingsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Hall bookings · Ruxstar", robots: { index: false } };

export default async function HallDeskBookingsPage({ params }: Props) {
  const { id } = await params;
  return <HallDeskBookingsScreen id={id} />;
}
