import type { Metadata } from "next";
import { BookScreen } from "@/components/halls/BookScreen";
import { bookQuery } from "@/lib/halls";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ hall?: string; date?: string; session?: string }> };

export const metadata: Metadata = { title: "Book a hall · Ruxstar", robots: { index: false } };

/** `?hall=` picks the hall, `?date=YYYY-MM-DD` the day and `?session=` the session, for links from the venue page and back from sign-in. */
export default async function BookHallPage({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <BookScreen id={id} {...bookQuery(query)} />;
}
