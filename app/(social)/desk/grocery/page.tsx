import type { Metadata } from "next";
import { DeskStoresScreen } from "../../store/screen";

export const metadata: Metadata = { title: "Grocery desk · Ruxstar", robots: { index: false } };

export default function DeskGroceryPage() {
  return <DeskStoresScreen module="grocery" />;
}
