import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isApptModule } from "@/lib/appointments";
import { ApptBoardScreen } from "./screen";

type Props = { params: Promise<{ module: string; id: string }>; searchParams: Promise<{ date?: string }> };

export const metadata: Metadata = { title: "Board · Ruxstar", robots: { index: false } };

export default async function ApptBoardPage({ params, searchParams }: Props) {
  const [{ module, id }, { date }] = await Promise.all([params, searchParams]);
  if (!isApptModule(module)) notFound();
  return <ApptBoardScreen module={module} id={id} date={date} />;
}
