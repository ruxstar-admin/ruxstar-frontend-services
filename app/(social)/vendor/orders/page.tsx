import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/vendor/parts";
import { SalesScreen } from "./screen";

export const metadata: Metadata = { title: "Orders · Ruxstar", robots: { index: false } };

export default function SalesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <SalesScreen />
    </Suspense>
  );
}
