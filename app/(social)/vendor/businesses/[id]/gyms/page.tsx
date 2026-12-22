import type { Metadata } from "next";
import { BusinessGymsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Gyms · Ruxstar", robots: { index: false } };

export default async function BusinessGymsPage({ params }: Props) {
  return <BusinessGymsScreen id={(await params).id} />;
}
