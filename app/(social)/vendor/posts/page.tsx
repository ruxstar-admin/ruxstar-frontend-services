import type { Metadata } from "next";
import { VendorPostsScreen } from "./screen";

export const metadata: Metadata = { title: "Business posts · Ruxstar", robots: { index: false } };

type Props = { searchParams: Promise<{ business?: string }> };

export default async function VendorPostsPage({ searchParams }: Props) {
  return <VendorPostsScreen business={(await searchParams).business} />;
}
