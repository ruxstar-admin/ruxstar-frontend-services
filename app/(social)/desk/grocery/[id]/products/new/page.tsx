import type { Metadata } from "next";
import { NewProductScreen } from "../../../../../store/[id]/products/new/screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Add a product · Ruxstar", robots: { index: false } };

export default async function NewGroceryProductPage({ params }: Props) {
  return <NewProductScreen id={(await params).id} module="grocery" />;
}
