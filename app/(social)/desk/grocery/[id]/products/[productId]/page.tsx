import type { Metadata } from "next";
import { EditProductScreen } from "../../../../../store/[id]/products/[productId]/screen";

type Props = { params: Promise<{ id: string; productId: string }> };

export const metadata: Metadata = { title: "Product · Ruxstar", robots: { index: false } };

export default async function EditGroceryProductPage({ params }: Props) {
  const { id, productId } = await params;
  return <EditProductScreen id={id} productId={productId} module="grocery" />;
}
