import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isApptModule } from "@/lib/appointments";
import { WaitingScreen } from "./screen";

type Props = { params: Promise<{ module: string; id: string }> };

export const metadata: Metadata = { title: "Now seeing · Ruxstar", robots: { index: false } };

export default async function WaitingPage({ params }: Props) {
  const { module, id } = await params;
  if (!isApptModule(module)) notFound();
  return <WaitingScreen module={module} id={id} />;
}
