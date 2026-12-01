import type { Metadata } from "next";
import { FindCommunitiesScreen } from "./screen";

export const metadata: Metadata = { title: "Communities · Ruxstar", description: "Find public communities on Ruxstar: read them, join them, or start your own." };

export default function CommunitiesPage() {
  return <FindCommunitiesScreen />;
}
