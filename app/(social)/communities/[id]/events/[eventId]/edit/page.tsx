import type { Metadata } from "next";
import { EventForm } from "@/components/events/EventForm";

type Props = { params: Promise<{ id: string; eventId: string }> };

export const metadata: Metadata = { title: "Edit event · Ruxstar", robots: { index: false } };

export default async function EditCommunityEventPage({ params }: Props) {
  const { id, eventId } = await params;
  return <EventForm key={eventId} eventId={eventId} host={{ kind: "community", communityId: id }} />;
}