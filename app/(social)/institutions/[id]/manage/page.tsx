import type { Metadata } from "next";
import { ManageScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Manage institution · Ruxstar", robots: { index: false } };

export default async function ManageInstitutionPage({ params }: Props) {
  const { id } = await params;
  return <ManageScreen key={id} id={id} />;
}
