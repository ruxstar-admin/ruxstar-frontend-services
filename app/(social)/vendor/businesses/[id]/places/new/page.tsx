import type { Metadata } from "next";
import { PlaceForm } from "@/components/appointments/PlaceForm";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "New salon or clinic · Ruxstar", robots: { index: false } };

export default async function NewPlacePage({ params }: Props) {
  return <PlaceForm businessId={(await params).id} />;
}
