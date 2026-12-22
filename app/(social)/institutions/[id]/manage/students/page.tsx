import type { Metadata } from "next";
import { StudentsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Students · Ruxstar", robots: { index: false } };

export default async function StudentsPage({ params }: Props) {
  const { id } = await params;
  return <StudentsScreen key={id} id={id} />;
}
