import type { Metadata } from "next";
import { ConsoleVenueScreen } from "@/components/halls/ConsoleVenue";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Function hall · Ruxstar console", robots: { index: false } };

export default async function HallCasePage({ params }: Props) {
  const { id } = await params;
  return <ConsoleVenueScreen key={id} id={id} />;
}
