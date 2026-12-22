import type { Metadata } from "next";
import { StoreOrderCaseScreen } from "../../store-orders/[id]/screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Grocery order · Ruxstar console", robots: { index: false } };

export default async function GroceryOrderCasePage({ params }: Props) {
  return <StoreOrderCaseScreen id={(await params).id} module="grocery" />;
}
