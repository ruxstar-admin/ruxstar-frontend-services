import type { Metadata } from "next";
import { BusinessPlacesScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Salons and clinics · Ruxstar", robots: { index: false } };

export default async function BusinessPlacesPage({ params }: Props) {
  return <BusinessPlacesScreen id={(await params).id} />;
}
