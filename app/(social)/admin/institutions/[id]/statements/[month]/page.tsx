import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConsoleStatementScreen } from "./screen";

type Props = { params: Promise<{ id: string; month: string }> };

export const metadata: Metadata = { title: "Institution statement · Ruxstar console", robots: { index: false } };

export default async function ConsoleStatementPage({ params }: Props) {
  const { id, month } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) notFound();
  return <ConsoleStatementScreen key={`${id}/${month}`} id={id} month={month} />;
}
