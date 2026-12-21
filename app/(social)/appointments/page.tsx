import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isApptModule } from "@/lib/appointments";
import { MyAppointmentsScreen } from "./screen";

type Props = { searchParams: Promise<{ module?: string; order?: string }> };

export const metadata: Metadata = { title: "Your appointments · Ruxstar", robots: { index: false } };

/** `?module=clinic` opens on clinics. Cashfree sends the customer back here with the module and `?order=<id>`. */
export default async function AppointmentsPage({ searchParams }: Props) {
  const { module, order } = await searchParams;
  const kind = isApptModule(module) ? module : "salon";
  if (order && /^[a-f\d]{24}$/i.test(order)) redirect(`/appointments/${kind}/${order}?fresh=1`);
  return <MyAppointmentsScreen initialModule={kind} />;
}
