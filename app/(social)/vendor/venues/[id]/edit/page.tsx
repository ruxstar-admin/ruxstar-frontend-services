import type { Metadata } from "next";
import { VenueForm } from "@/components/halls/VenueForm";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Edit venue · Ruxstar", robots: { index: false } };

export default async function EditVenuePage({ params }: Props) {
  return <VenueForm venueId={(await params).id} />;
}
