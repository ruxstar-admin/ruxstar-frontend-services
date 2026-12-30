import type { Metadata } from "next";
import { PodOrdersScreen } from "./screen";

type Props = { searchParams: Promise<{ when?: string | string[] }> };

export const metadata: Metadata = { title: "Print orders · Ruxstar console", robots: { index: false } };

export default async function PodOrdersPage({ searchParams }: Props) {
  const { when } = await searchParams;
  const placed = when === "today" || when === "week" || when === "open" ? when : undefined;
  return <PodOrdersScreen when={placed} />;
}
