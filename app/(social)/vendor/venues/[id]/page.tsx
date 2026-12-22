import type { Metadata } from "next";
import { VendorVenueScreen } from "./screen";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ fresh?: string }> };

export const metadata: Metadata = { title: "Venue · Ruxstar", robots: { index: false } };

/** `?fresh=1` right after creating it. */
export default async function VendorVenuePage({ params, searchParams }: Props) {
  const [{ id }, { fresh }] = await Promise.all([params, searchParams]);
  return <VendorVenueScreen id={id} fresh={fresh === "1"} />;
}
