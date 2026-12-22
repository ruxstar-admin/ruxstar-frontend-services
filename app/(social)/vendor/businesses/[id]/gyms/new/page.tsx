import type { Metadata } from "next";
import { GymForm } from "@/components/gym/GymForm";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "New gym · Ruxstar", robots: { index: false } };

export default async function NewGymPage({ params }: Props) {
  return <GymForm businessId={(await params).id} />;
}
