import type { Metadata } from "next";
import { institutionOf } from "../institution";
import { RepresentativesScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Representatives · Ruxstar", robots: { index: false } };

export default async function RepresentativesPage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <RepresentativesScreen key={institutionId} id={institutionId} />;
}