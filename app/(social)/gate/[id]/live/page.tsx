import type { Metadata } from "next";
import { LiveGatesScreen } from "@/components/events/LiveGates";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Live gates · Ruxstar", robots: { index: false } };

export default async function Page({ params }: Props) {
  return <LiveGatesScreen id={(await params).id} />;
}
