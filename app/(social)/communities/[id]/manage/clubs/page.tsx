import type { Metadata } from "next";
import { institutionOf } from "../institution";
import { ClubsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Clubs · Ruxstar", robots: { index: false } };

export default async function ClubsPage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <ClubsScreen key={institutionId} id={institutionId} />;
}