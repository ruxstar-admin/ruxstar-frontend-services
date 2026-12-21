import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isApptModule } from "@/lib/appointments";
import { ManagePlaceScreen } from "./screen";

type Props = { params: Promise<{ module: string; id: string }>; searchParams: Promise<{ fresh?: string }> };

export const metadata: Metadata = { title: "Salon or clinic · Ruxstar", robots: { index: false } };

export default async function ManagePlacePage({ params, searchParams }: Props) {
  const [{ module, id }, { fresh }] = await Promise.all([params, searchParams]);
  if (!isApptModule(module)) notFound();
  return <ManagePlaceScreen module={module} id={id} fresh={fresh === "1"} />;
}
