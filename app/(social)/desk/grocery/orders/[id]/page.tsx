import type { Metadata } from "next";
import { DeskOrderScreen } from "../../../../store/orders/[id]/screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Grocery order · Ruxstar", robots: { index: false } };

export default async function DeskGroceryOrderPage({ params }: Props) {
  return <DeskOrderScreen id={(await params).id} module="grocery" />;
}
