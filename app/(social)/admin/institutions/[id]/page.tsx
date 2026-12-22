import type { Metadata } from "next";
import { InstitutionCaseScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Institution · Ruxstar console", robots: { index: false } };

export default async function InstitutionCasePage({ params }: Props) {
  const { id } = await params;
  return <InstitutionCaseScreen key={id} id={id} />;
}
