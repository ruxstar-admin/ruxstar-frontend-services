import type { Metadata } from "next";
import { NewEventScreen } from "./screen";

export const metadata: Metadata = { title: "Create an event · Ruxstar", robots: { index: false } };

export default function NewEventPage() {
  return <NewEventScreen />;
}
