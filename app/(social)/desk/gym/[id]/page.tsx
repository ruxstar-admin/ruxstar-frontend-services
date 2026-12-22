import type { Metadata } from "next";
import { GymDeskScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Gym desk · Ruxstar", robots: { index: false } };

export default async function GymDeskPage({ params }: Props) {
  const { id } = await params;
  return <GymDeskScreen id={id} />;
}
