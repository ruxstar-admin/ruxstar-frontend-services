import type { Metadata } from "next";
import { institutionOf } from "../institution";
import { RosterScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Student roster · Ruxstar", robots: { index: false } };

export default async function RosterPage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <RosterScreen key={institutionId} id={institutionId} />;
}
