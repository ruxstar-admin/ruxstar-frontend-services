import type { Metadata } from "next";
import { StoreSetupScreen } from "../store/screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Delivery times & returns · Ruxstar", robots: { index: false } };

export default async function GrocerySetupPage({ params }: Props) {
  return <StoreSetupScreen id={(await params).id} module="grocery" />;
}
