import type { Metadata } from "next";
import { BusinessVenuesScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Venues · Ruxstar", robots: { index: false } };

export default async function BusinessVenuesPage({ params }: Props) {
  return <BusinessVenuesScreen id={(await params).id} />;
}
