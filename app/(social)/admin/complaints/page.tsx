import type { Metadata } from "next";
import { ComplaintsScreen } from "./screen";

type Props = { searchParams: Promise<{ propertyId?: string }> };

export const metadata: Metadata = { title: "Hostel complaints · Ruxstar console", robots: { index: false } };

export default async function ComplaintsPage({ searchParams }: Props) {
  const { propertyId } = await searchParams;
  return <ComplaintsScreen propertyId={typeof propertyId === "string" ? propertyId : undefined} />;
}
