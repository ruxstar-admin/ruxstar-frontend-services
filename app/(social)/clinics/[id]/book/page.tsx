import type { Metadata } from "next";
import { BookScreen } from "@/components/appointments/BookScreen";
import { bookQuery } from "@/lib/appointments";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ services?: string; staff?: string; date?: string }> };

export const metadata: Metadata = { title: "Book an appointment · Ruxstar", robots: { index: false } };

/** `?services=` picks those consultations, `?staff=` the doctor and `?date=YYYY-MM-DD` the day, for links from the clinic page and back from sign-in. */
export default async function BookClinicPage({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <BookScreen module="clinic" id={id} {...bookQuery(query)} />;
}
