import type { Metadata } from "next";
import { AddOnForm } from "@/components/halls/AddOnForm";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "New add-on · Ruxstar", robots: { index: false } };

export default async function NewAddOnPage({ params }: Props) {
  return <AddOnForm venueId={(await params).id} />;
}
