import type { Metadata } from "next";
import { PackageForm } from "@/components/halls/PackageForm";

type Props = { params: Promise<{ id: string; packageId: string }> };

export const metadata: Metadata = { title: "Package · Ruxstar", robots: { index: false } };

export default async function EditPackagePage({ params }: Props) {
  const { id, packageId } = await params;
  return <PackageForm venueId={id} packageId={packageId} />;
}
