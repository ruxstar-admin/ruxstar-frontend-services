import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isApptModule } from "@/lib/appointments";
import { ApptBookingsScreen } from "./screen";

type Props = { params: Promise<{ module: string; id: string }> };

export const metadata: Metadata = { title: "Appointments · Ruxstar", robots: { index: false } };

export default async function ApptBookingsPage({ params }: Props) {
  const { module, id } = await params;
  if (!isApptModule(module)) notFound();
  return <ApptBookingsScreen module={module} id={id} />;
}
