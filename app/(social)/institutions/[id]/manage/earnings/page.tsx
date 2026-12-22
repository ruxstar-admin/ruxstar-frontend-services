import type { Metadata } from "next";
import { EarningsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Earnings · Ruxstar", robots: { index: false } };

export default async function EarningsPage({ params }: Props) {
  const { id } = await params;
  return <EarningsScreen key={id} id={id} />;
}
