import type { Metadata } from "next";
import { SharedScreen } from "./screen";

type Props = { params: Promise<{ token: string }> };

/** The address is the key to it, so it stays out of search results and isn't passed on to other sites. */
export const metadata: Metadata = { title: "Shared Passport · Ruxstar", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Loaded in the browser only: each opening is logged for the owner with who looked. */
export default async function SharedPage({ params }: Props) {
  const { token } = await params;
  return <SharedScreen key={token} token={token} />;
}
