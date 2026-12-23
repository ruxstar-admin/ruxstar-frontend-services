import type { Metadata } from "next";
import { institutionOf } from "../institution";
import { StudentsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Students · Ruxstar", robots: { index: false } };

export default async function StudentsPage({ params }: Props) {
  const institutionId = await institutionOf((await params).id);
  return <StudentsScreen key={institutionId} id={institutionId} />;
}