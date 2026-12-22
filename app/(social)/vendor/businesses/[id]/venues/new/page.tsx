import type { Metadata } from "next";
import { VenueForm } from "@/components/halls/VenueForm";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "New venue · Ruxstar", robots: { index: false } };

export default async function NewVenuePage({ params }: Props) {
  return <VenueForm businessId={(await params).id} />;
}
