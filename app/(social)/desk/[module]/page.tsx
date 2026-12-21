import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isApptModule, WORDS } from "@/lib/appointments";
import { DeskPlacesScreen } from "./screen";

type Props = { params: Promise<{ module: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { module } = await params;
  return { title: isApptModule(module) ? `${WORDS[module].label} · Ruxstar` : "Ruxstar", robots: { index: false } };
}

export default async function DeskPlacesPage({ params }: Props) {
  const { module } = await params;
  if (!isApptModule(module)) notFound();
  return <DeskPlacesScreen module={module} />;
}
