import type { Metadata } from "next";
import { EventForm } from "@/components/events/EventForm";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "New event · Ruxstar", robots: { index: false } };

export default async function NewCommunityEventPage({ params }: Props) {
  const { id } = await params;
  return <EventForm key={id} host={{ kind: "community", communityId: id }} />;
}