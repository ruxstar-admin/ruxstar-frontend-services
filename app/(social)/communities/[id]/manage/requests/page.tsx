import type { Metadata } from "next";
import { institutionOf } from "../institution";
import { RequestsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Join requests · Ruxstar", robots: { index: false } };

export default async function JoinRequestsPage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <RequestsScreen key={institutionId} id={institutionId} />;
}