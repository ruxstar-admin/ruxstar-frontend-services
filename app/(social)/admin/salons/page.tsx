import type { Metadata } from "next";
import { ConsolePlacesScreen } from "@/components/appointments/ConsolePlaces";

export const metadata: Metadata = { title: "Salons · Ruxstar console", robots: { index: false } };

export default function SalonsPage() {
  return <ConsolePlacesScreen module="salon" />;
}
