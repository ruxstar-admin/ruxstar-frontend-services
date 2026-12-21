import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isApptModule } from "@/lib/appointments";
import { ApptDeskScreen } from "./screen";

type Props = { params: Promise<{ module: string; id: string }>; searchParams: Promise<{ cancel?: string }> };

export const metadata: Metadata = { title: "Appointment · Ruxstar", robots: { index: false } };

export default async function ApptDeskPage({ params, searchParams }: Props) {
  const [{ module, id }, { cancel }] = await Promise.all([params, searchParams]);
  if (!isApptModule(module)) notFound();
  return <ApptDeskScreen module={module} id={id} cancel={cancel === "1"} />;
}
