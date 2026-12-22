import type { Metadata } from "next";
import { HallForm } from "@/components/halls/HallForm";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "New hall · Ruxstar", robots: { index: false } };

export default async function NewHallPage({ params }: Props) {
  return <HallForm venueId={(await params).id} />;
}
