import type { Metadata } from "next";
import { DeskComplaintsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Tenant problems · Ruxstar", robots: { index: false } };

export default async function DeskComplaintsPage({ params }: Props) {
  return <DeskComplaintsScreen id={(await params).id} />;
}
