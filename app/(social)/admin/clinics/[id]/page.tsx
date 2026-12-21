import type { Metadata } from "next";
import { ConsolePlaceScreen } from "@/components/appointments/ConsolePlace";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Clinic · Ruxstar console", robots: { index: false } };

export default async function ClinicCasePage({ params }: Props) {
  const { id } = await params;
  return <ConsolePlaceScreen key={id} module="clinic" id={id} />;
}
