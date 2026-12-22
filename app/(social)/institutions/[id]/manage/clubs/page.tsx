import type { Metadata } from "next";
import { ClubsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Clubs · Ruxstar", robots: { index: false } };

export default async function ClubsPage({ params }: Props) {
  const { id } = await params;
  return <ClubsScreen key={id} id={id} />;
}
