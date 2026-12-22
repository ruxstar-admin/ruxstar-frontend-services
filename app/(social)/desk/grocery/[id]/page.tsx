import type { Metadata } from "next";
import { DeskOrdersScreen } from "../../../store/[id]/screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Grocery orders · Ruxstar", robots: { index: false } };

export default async function DeskGroceryOrdersPage({ params }: Props) {
  return <DeskOrdersScreen id={(await params).id} module="grocery" />;
}
