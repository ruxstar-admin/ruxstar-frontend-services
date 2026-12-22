import type { Metadata } from "next";
import { CheckoutScreen } from "../../../cart/checkout/screen";

export const metadata: Metadata = { title: "Checkout · Ruxstar", robots: { index: false } };

export default function GroceryCheckoutPage() {
  return <CheckoutScreen module="grocery" />;
}
