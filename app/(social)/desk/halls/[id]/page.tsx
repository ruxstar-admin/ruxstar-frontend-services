import type { Metadata } from "next";
import { HallsDeskScreen } from "./screen";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string; hall?: string }> };

export const metadata: Metadata = { title: "Hall calendar · Ruxstar", robots: { index: false } };

export default async function HallsDeskPage({ params, searchParams }: Props) {
  const [{ id }, { month, hall }] = await Promise.all([params, searchParams]);
  return <HallsDeskScreen id={id} month={month} hall={hall} />;
}
