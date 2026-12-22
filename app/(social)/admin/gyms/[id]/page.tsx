import type { Metadata } from "next";
import { ConsoleGymScreen } from "@/components/gym/ConsoleGym";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Gym · Ruxstar console", robots: { index: false } };

export default async function GymCasePage({ params }: Props) {
  const { id } = await params;
  return <ConsoleGymScreen key={id} id={id} />;
}
