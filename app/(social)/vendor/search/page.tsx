import type { Metadata } from "next";
import { VendorSearchScreen } from "./screen";

type Props = { searchParams: Promise<{ q?: string; business?: string }> };

export const metadata: Metadata = { title: "Search · Vendor portal", robots: { index: false } };

export default async function VendorSearchPage({ searchParams }: Props) {
  const { q, business } = await searchParams;
  return <VendorSearchScreen q={q ?? ""} business={business ?? ""} />;
}
