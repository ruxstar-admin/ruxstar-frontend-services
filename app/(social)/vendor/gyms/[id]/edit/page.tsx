import type { Metadata } from "next";
import { GymForm } from "@/components/gym/GymForm";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Edit gym · Ruxstar", robots: { index: false } };

export default async function EditGymPage({ params }: Props) {
  return <GymForm gymId={(await params).id} />;
}
