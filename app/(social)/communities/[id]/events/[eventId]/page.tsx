import type { Metadata } from "next";
import { ManageEventScreen } from "@/components/events/EventDashboard";

type Props = { params: Promise<{ id: string; eventId: string }>; searchParams: Promise<{ fresh?: string }> };

export const metadata: Metadata = { title: "Event · Ruxstar", robots: { index: false } };

/** `?fresh=1` right after the form saves a new draft. */
export default async function CommunityEventPage({ params, searchParams }: Props) {
  const [{ id, eventId }, { fresh }] = await Promise.all([params, searchParams]);
  return <ManageEventScreen key={eventId} id={eventId} fresh={fresh === "1"} host={{ kind: "community", communityId: id }} />;
}