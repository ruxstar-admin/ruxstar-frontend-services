import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlaceForm } from "@/components/appointments/PlaceForm";
import { isApptModule } from "@/lib/appointments";

type Props = { params: Promise<{ module: string; id: string }> };

export const metadata: Metadata = { title: "Edit salon or clinic · Ruxstar", robots: { index: false } };

export default async function EditPlacePage({ params }: Props) {
  const { module, id } = await params;
  if (!isApptModule(module)) notFound();
  return <PlaceForm module={module} placeId={id} />;
}
