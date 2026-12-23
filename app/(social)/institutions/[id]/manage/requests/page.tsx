import type { Metadata } from "next";
import { movedTo } from "../../moved";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Join requests · Ruxstar", robots: { index: false } };

export default async function MovedPage({ params }: Props) {
  return movedTo((await params).id, "/manage/requests");
}