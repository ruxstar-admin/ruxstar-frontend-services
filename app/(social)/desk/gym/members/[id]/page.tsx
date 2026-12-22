import type { Metadata } from "next";
import { GymDeskMemberScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Gym member · Ruxstar", robots: { index: false } };

export default async function GymDeskMemberPage({ params }: Props) {
  const { id } = await params;
  return <GymDeskMemberScreen id={id} />;
}
