import type { Metadata } from "next";
import { StoreProductCaseScreen } from "../../store-products/[id]/screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Grocery product · Ruxstar console", robots: { index: false } };

export default async function GroceryProductCasePage({ params }: Props) {
  return <StoreProductCaseScreen id={(await params).id} module="grocery" />;
}
