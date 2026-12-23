import type { Metadata } from "next";
import { CommunityCheckInScreen } from "./screen";

type Props = { params: Promise<{ id: string; eventId: string }> };

export const metadata: Metadata = { title: "Check in · Ruxstar", robots: { index: false } };

export default async function CommunityCheckInPage({ params }: Props) {
  const { id, eventId } = await params;
  return <CommunityCheckInScreen key={eventId} communityId={id} eventId={eventId} />;
}