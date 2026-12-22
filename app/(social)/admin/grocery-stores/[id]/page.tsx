import type { Metadata } from "next";
import { StoreCaseScreen } from "../../stores/[id]/screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Grocery store · Ruxstar console", robots: { index: false } };

export default async function GroceryStoreCasePage({ params }: Props) {
  return <StoreCaseScreen id={(await params).id} module="grocery" />;
}
