import type { Metadata } from "next";
import { AccessScreen } from "./screen";

type Props = { searchParams: Promise<{ share?: string | string[] }> };

export const metadata: Metadata = { title: "Access history · Ruxstar", robots: { index: false } };

/** `?share=` narrows it to one temporary link. */
export default async function AccessPage({ searchParams }: Props) {
  const { share } = await searchParams;
  const id = typeof share === "string" ? share : undefined;
  return <AccessScreen key={id ?? ""} share={id} />;
}
