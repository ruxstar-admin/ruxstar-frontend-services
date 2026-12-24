import type { Metadata } from "next";
import { institutionOf } from "../institution";
import { ClubProposalsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Club proposals · Ruxstar", robots: { index: false } };

export default async function ClubProposalsPage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <ClubProposalsScreen key={institutionId} id={institutionId} />;
}
