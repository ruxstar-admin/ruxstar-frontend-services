import type { Metadata } from "next";
import { ConsolePlacesScreen } from "@/components/appointments/ConsolePlaces";

export const metadata: Metadata = { title: "Clinics · Ruxstar console", robots: { index: false } };

export default function ClinicsPage() {
  return <ConsolePlacesScreen module="clinic" />;
}
