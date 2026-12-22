import type { Metadata } from "next";
import { CartScreen } from "../../cart/screen";

export const metadata: Metadata = { title: "Your grocery cart · Ruxstar", robots: { index: false } };

/** Kept apart from the local shops' cart, so a grocery run never empties it. */
export default function GroceryCartPage() {
  return <CartScreen module="grocery" />;
}
