import type { Metadata } from "next";
import { VisitScreen } from "@/components/halls/VisitScreen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Ask to see the venue · Ruxstar", robots: { index: false } };

export default async function VisitPage({ params }: Props) {
  const { id } = await params;
  return <VisitScreen id={id} />;
}
