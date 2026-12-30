import type { Metadata } from "next";
import { DeskSalesScreen } from "@/components/events/DeskSales";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Event sales · Ruxstar", robots: { index: false } };

export default async function Page({ params }: Props) {
  return <DeskSalesScreen id={(await params).id} />;
}
