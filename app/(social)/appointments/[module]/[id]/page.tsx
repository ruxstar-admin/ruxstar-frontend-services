import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isApptModule } from "@/lib/appointments";
import { AppointmentScreen } from "./screen";

type Props = { params: Promise<{ module: string; id: string }>; searchParams: Promise<{ fresh?: string }> };

export const metadata: Metadata = { title: "Your appointment · Ruxstar", robots: { index: false } };

/** `/appointments/salon/<id>` or `/appointments/clinic/<id>`. `?fresh=1` after booking or paying shows the confirmation at the top. */
export default async function AppointmentPage({ params, searchParams }: Props) {
  const [{ module, id }, { fresh }] = await Promise.all([params, searchParams]);
  if (!isApptModule(module)) notFound();
  return <AppointmentScreen module={module} id={id} fresh={fresh === "1"} />;
}
