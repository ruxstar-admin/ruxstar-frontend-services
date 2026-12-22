import type { Metadata } from "next";
import { GymDeskMembersScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Gym members · Ruxstar", robots: { index: false } };

export default async function GymDeskMembersPage({ params }: Props) {
  const { id } = await params;
  return <GymDeskMembersScreen id={id} />;
}
