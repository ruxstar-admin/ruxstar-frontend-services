import type { Metadata } from "next";
import { StoresScreen } from "../stores/screen";

export const metadata: Metadata = { title: "Grocery stores · Ruxstar console", robots: { index: false } };

export default function GroceryStoresPage() {
  return <StoresScreen module="grocery" />;
}
