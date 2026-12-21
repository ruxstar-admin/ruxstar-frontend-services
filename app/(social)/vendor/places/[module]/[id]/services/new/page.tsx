import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServiceForm } from "@/components/appointments/ServiceForm";
import { isApptModule } from "@/lib/appointments";

type Props = { params: Promise<{ module: string; id: string }> };

export const metadata: Metadata = { title: "Add a service · Ruxstar", robots: { index: false } };

export default async function NewServicePage({ params }: Props) {
  const { module, id } = await params;
  if (!isApptModule(module)) notFound();
  return <ServiceForm module={module} placeId={id} />;
}
