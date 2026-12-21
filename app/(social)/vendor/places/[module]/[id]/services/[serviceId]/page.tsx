import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServiceForm } from "@/components/appointments/ServiceForm";
import { isApptModule } from "@/lib/appointments";

type Props = { params: Promise<{ module: string; id: string; serviceId: string }> };

export const metadata: Metadata = { title: "Service · Ruxstar", robots: { index: false } };

export default async function EditServicePage({ params }: Props) {
  const { module, id, serviceId } = await params;
  if (!isApptModule(module)) notFound();
  return <ServiceForm module={module} placeId={id} serviceId={serviceId} />;
}
