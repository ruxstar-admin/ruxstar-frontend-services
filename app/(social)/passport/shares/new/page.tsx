import type { Metadata } from "next";
import { NewShareScreen } from "./screen";

type Props = { searchParams: Promise<{ record?: string | string[] }> };

export const metadata: Metadata = { title: "Generate temporary QR · Ruxstar", robots: { index: false } };

/** `?record=` starts with that record picked. */
export default async function NewSharePage({ searchParams }: Props) {
  const { record } = await searchParams;
  return <NewShareScreen record={typeof record === "string" ? record : undefined} />;
}
