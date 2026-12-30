import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/vendor/parts";
import { VendorInvoicesScreen } from "./screen";

export const metadata: Metadata = { title: "Invoices · Vendor portal · Ruxstar", robots: { index: false } };

export default function VendorInvoicesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <VendorInvoicesScreen />
    </Suspense>
  );
}
