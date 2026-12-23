import type { Metadata } from "next";
import type { CommunityKind } from "@/lib/api/communities";
import { FindCommunitiesScreen } from "./screen";

export const metadata: Metadata = {
  title: "Communities · Ruxstar",
  description: "Find public communities, colleges and their clubs on Ruxstar: read them, join them, or start your own.",
};

type Props = { searchParams: Promise<{ kind?: string | string[] }> };

const KINDS: CommunityKind[] = ["general", "college", "club"];

export default async function CommunitiesPage({ searchParams }: Props) {
  const { kind } = await searchParams;
  const initial = KINDS.find((k) => k === kind) ?? null;
  return <FindCommunitiesScreen initialKind={initial} />;
}
