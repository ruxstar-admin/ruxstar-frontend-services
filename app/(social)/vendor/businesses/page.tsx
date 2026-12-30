import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/vendor/parts";
import { BusinessesScreen } from "./screen";

export const metadata: Metadata = { title: "Businesses · Ruxstar", robots: { index: false } };

export default function BusinessesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <BusinessesScreen />
    </Suspense>
  );
}
