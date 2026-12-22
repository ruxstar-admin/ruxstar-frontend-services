import type { Metadata } from "next";
import { RepresentativesScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Representatives · Ruxstar", robots: { index: false } };

export default async function RepresentativesPage({ params }: Props) {
  const { id } = await params;
  return <RepresentativesScreen key={id} id={id} />;
}
