import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StaffForm } from "@/components/appointments/StaffForm";
import { isApptModule } from "@/lib/appointments";

type Props = { params: Promise<{ module: string; id: string; staffId: string }> };

export const metadata: Metadata = { title: "Stylist or doctor · Ruxstar", robots: { index: false } };

export default async function EditStaffPage({ params }: Props) {
  const { module, id, staffId } = await params;
  if (!isApptModule(module)) notFound();
  return <StaffForm module={module} placeId={id} staffId={staffId} />;
}
