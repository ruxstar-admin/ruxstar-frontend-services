import type { Metadata } from "next";
import { ConsolePlaceScreen } from "@/components/appointments/ConsolePlace";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Salon · Ruxstar console", robots: { index: false } };

export default async function SalonCasePage({ params }: Props) {
  const { id } = await params;
  return <ConsolePlaceScreen key={id} module="salon" id={id} />;
}
