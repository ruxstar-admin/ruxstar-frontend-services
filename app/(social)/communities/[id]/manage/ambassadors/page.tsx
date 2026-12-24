import type { Metadata } from "next";
import { institutionOf } from "../institution";
import { AmbassadorsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Campus ambassadors · Ruxstar", robots: { index: false } };

export default async function AmbassadorsPage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <AmbassadorsScreen key={institutionId} id={institutionId} />;
}
