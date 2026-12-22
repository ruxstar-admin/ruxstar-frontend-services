import type { Metadata } from "next";
import { MyInstitutionsScreen } from "./screen";

export const metadata: Metadata = { title: "Your institutions · Ruxstar", robots: { index: false } };

export default function MyInstitutionsPage() {
  return <MyInstitutionsScreen />;
}
