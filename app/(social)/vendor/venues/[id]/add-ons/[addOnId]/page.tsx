import type { Metadata } from "next";
import { AddOnForm } from "@/components/halls/AddOnForm";

type Props = { params: Promise<{ id: string; addOnId: string }> };

export const metadata: Metadata = { title: "Add-on · Ruxstar", robots: { index: false } };

export default async function EditAddOnPage({ params }: Props) {
  const { id, addOnId } = await params;
  return <AddOnForm venueId={id} addOnId={addOnId} />;
}
