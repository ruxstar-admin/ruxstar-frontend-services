import type { Metadata } from "next";
import { EventBookingsScreen } from "@/components/events/EventBookings";

type Props = { params: Promise<{ id: string; eventId: string }> };

export const metadata: Metadata = { title: "Attendees · Ruxstar", robots: { index: false } };

export default async function CommunityEventAttendeesPage({ params }: Props) {
  const { id, eventId } = await params;
  return <EventBookingsScreen key={eventId} id={eventId} host={{ kind: "community", communityId: id }} />;
}