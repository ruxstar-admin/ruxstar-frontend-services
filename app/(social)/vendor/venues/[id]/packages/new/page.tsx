import type { Metadata } from "next";
import { PackageForm } from "@/components/halls/PackageForm";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "New package · Ruxstar", robots: { index: false } };

export default async function NewPackagePage({ params }: Props) {
  return <PackageForm venueId={(await params).id} />;
}
