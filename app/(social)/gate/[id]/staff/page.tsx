import type { Metadata } from "next";
import { EventStaffScreen } from "@/components/events/EventStaff";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Event staff · Ruxstar", robots: { index: false } };

export default async function Page({ params }: Props) {
  return <EventStaffScreen id={(await params).id} />;
}
