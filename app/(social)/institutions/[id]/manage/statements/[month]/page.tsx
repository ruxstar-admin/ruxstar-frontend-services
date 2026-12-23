import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { movedTo } from "../../../moved";

type Props = { params: Promise<{ id: string; month: string }> };

export const metadata: Metadata = { title: "Statement · Ruxstar", robots: { index: false } };

export default async function MovedStatementPage({ params }: Props) {
  const { id, month } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) notFound();
  return movedTo(id, `/manage/statements/${month}`);
}