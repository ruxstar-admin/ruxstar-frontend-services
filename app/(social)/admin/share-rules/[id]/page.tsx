import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShareRuleScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Share rule · Ruxstar console", robots: { index: false } };

export default async function ShareRulePage({ params }: Props) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/.test(id)) notFound();
  return <ShareRuleScreen key={id} id={id} />;
}
