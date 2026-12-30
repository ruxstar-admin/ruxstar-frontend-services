import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isApptModule } from "@/lib/appointments";
import { DeskQueueScreen } from "./screen";

type Props = { params: Promise<{ module: string; id: string }> };

export const metadata: Metadata = { title: "Token queue · Ruxstar", robots: { index: false } };

export default async function DeskQueuePage({ params }: Props) {
  const { module, id } = await params;
  if (!isApptModule(module)) notFound();
  return <DeskQueueScreen module={module} id={id} />;
}
