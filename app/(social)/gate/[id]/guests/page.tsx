import type { Metadata } from "next";
import { GuestListScreen } from "./screen";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> };

export const metadata: Metadata = { title: "Guest list · Ruxstar", robots: { index: false } };

export default async function GuestListPage({ params, searchParams }: Props) {
  return <GuestListScreen id={(await params).id} doubles={(await searchParams).view === "doubles"} />;
}
