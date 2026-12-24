import type { Metadata } from "next";
import { institutionOf } from "../institution";
import { CertificatesScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Certificates · Ruxstar", robots: { index: false } };

export default async function CertificatesPage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <CertificatesScreen key={institutionId} id={institutionId} />;
}
