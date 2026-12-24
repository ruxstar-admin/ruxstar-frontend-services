import type { Metadata } from "next";
import { institutionOf } from "../institution";
import { WelcomeKitScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Welcome kit · Ruxstar", robots: { index: false } };

export default async function WelcomeKitPage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <WelcomeKitScreen key={institutionId} id={institutionId} />;
}
