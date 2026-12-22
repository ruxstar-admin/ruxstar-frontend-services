import type { Metadata } from "next";
import { ConsoleGymsScreen } from "@/components/gym/ConsoleGyms";

export const metadata: Metadata = { title: "Gyms · Ruxstar console", robots: { index: false } };

export default function GymsPage() {
  return <ConsoleGymsScreen />;
}
