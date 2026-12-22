import type { Metadata } from "next";
import { VendorGymScreen } from "./screen";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ fresh?: string }> };

export const metadata: Metadata = { title: "Gym · Ruxstar", robots: { index: false } };

/** `?fresh=1` right after creating it. */
export default async function VendorGymPage({ params, searchParams }: Props) {
  const [{ id }, { fresh }] = await Promise.all([params, searchParams]);
  return <VendorGymScreen id={id} fresh={fresh === "1"} />;
}
