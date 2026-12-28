import type { Metadata } from "next";
import { RecordScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Passport record · Ruxstar", robots: { index: false } };

export default async function RecordPage({ params }: Props) {
  const { id } = await params;
  return <RecordScreen key={id} id={id} />;
}
