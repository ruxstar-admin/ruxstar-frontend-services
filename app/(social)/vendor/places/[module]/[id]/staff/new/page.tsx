import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StaffForm } from "@/components/appointments/StaffForm";
import { isApptModule } from "@/lib/appointments";

type Props = { params: Promise<{ module: string; id: string }> };

export const metadata: Metadata = { title: "Add a stylist or doctor · Ruxstar", robots: { index: false } };

export default async function NewStaffPage({ params }: Props) {
  const { module, id } = await params;
  if (!isApptModule(module)) notFound();
  return <StaffForm module={module} placeId={id} />;
}
