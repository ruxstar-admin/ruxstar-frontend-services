import type { Metadata } from "next";
import { HallForm } from "@/components/halls/HallForm";

type Props = { params: Promise<{ id: string; hallId: string }> };

export const metadata: Metadata = { title: "Hall · Ruxstar", robots: { index: false } };

export default async function EditHallPage({ params }: Props) {
  const { id, hallId } = await params;
  return <HallForm venueId={id} hallId={hallId} />;
}
