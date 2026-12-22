import type { Metadata } from "next";
import { RequestsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Join requests · Ruxstar", robots: { index: false } };

export default async function JoinRequestsPage({ params }: Props) {
  const { id } = await params;
  return <RequestsScreen key={id} id={id} />;
}
