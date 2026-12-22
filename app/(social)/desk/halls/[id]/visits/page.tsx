import type { Metadata } from "next";
import { HallDeskVisitsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Site visits · Ruxstar", robots: { index: false } };

export default async function HallDeskVisitsPage({ params }: Props) {
  const { id } = await params;
  return <HallDeskVisitsScreen id={id} />;
}
