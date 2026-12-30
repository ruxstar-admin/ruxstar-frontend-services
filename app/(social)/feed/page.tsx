import type { Metadata } from "next";
import { FeedScreen } from "./screen";

export const metadata: Metadata = { title: "Feed · Ruxstar", robots: { index: false } };

export default async function FeedPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  return <FeedScreen communities={(await searchParams).tab === "communities"} />;
}
