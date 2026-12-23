import type { Metadata } from "next";
import { institutionOf } from "../institution";
import { MyProofScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Your proof · Ruxstar", robots: { index: false } };

export default async function MyProofPage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <MyProofScreen key={institutionId} id={institutionId} />;
}