import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { institutionOf } from "../../institution";
import { StatementScreen } from "./screen";

type Props = { params: Promise<{ id: string; month: string }> };

export const metadata: Metadata = { title: "Statement · Ruxstar", robots: { index: false } };

export default async function StatementPage({ params }: Props) {
  const { id, month } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) notFound();
  const institutionId = await institutionOf(id);
  return <StatementScreen key={`${institutionId}/${month}`} id={institutionId} month={month} />;
}