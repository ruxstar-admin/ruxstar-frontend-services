import type { Metadata } from "next";
import { SearchScreen } from "./screen";

export const metadata: Metadata = { title: "Search · Ruxstar", robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  // The screen reads the address itself; this keeps the page rendered per request.
  await searchParams;
  return <SearchScreen />;
}
