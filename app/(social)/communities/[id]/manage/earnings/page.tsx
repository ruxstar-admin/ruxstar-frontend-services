import type { Metadata } from "next";
import { institutionOf } from "../institution";
import { EarningsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Earnings · Ruxstar", robots: { index: false } };

export default async function EarningsPage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <EarningsScreen key={institutionId} id={institutionId} />;
}