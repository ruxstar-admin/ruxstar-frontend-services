import type { Metadata } from "next";
import { AmbassadorsScreen } from "./screen";

export const metadata: Metadata = { title: "Campus ambassadors · Ruxstar console", robots: { index: false } };

type Props = { searchParams: Promise<{ institutionId?: string }> };

export default async function AmbassadorsPage({ searchParams }: Props) {
  const { institutionId } = await searchParams;
  const one = institutionId && /^[a-f0-9]{24}$/.test(institutionId) ? institutionId : undefined;
  return <AmbassadorsScreen key={one ?? "all"} institutionId={one} />;
}
