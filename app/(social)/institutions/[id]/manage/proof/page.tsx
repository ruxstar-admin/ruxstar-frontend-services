import type { Metadata } from "next";
import { MyProofScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Your proof · Ruxstar", robots: { index: false } };

export default async function MyProofPage({ params }: Props) {
  const { id } = await params;
  return <MyProofScreen key={id} id={id} />;
}
