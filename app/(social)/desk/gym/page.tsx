import type { Metadata } from "next";
import { DeskGymsScreen } from "./screen";

export const metadata: Metadata = { title: "Gym desk · Ruxstar", robots: { index: false } };

export default function DeskGymsPage() {
  return <DeskGymsScreen />;
}
