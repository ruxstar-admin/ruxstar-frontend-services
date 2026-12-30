import type { Metadata } from "next";
import { ReplyReviews } from "@/components/reviews/ReplyReviews";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ unanswered?: string }> };

export const metadata: Metadata = { title: "Reviews · Ruxstar", robots: { index: false } };

export default async function BusinessReviewsPage({ params, searchParams }: Props) {
  return <ReplyReviews id={(await params).id} unanswered={(await searchParams).unanswered === "1"} />;
}
