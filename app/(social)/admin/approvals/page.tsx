import type { Metadata } from "next";
import { ApprovalsScreen } from "./screen";

export const metadata: Metadata = { title: "Approvals", robots: { index: false } };

export default function StaffPage() {
  return <ApprovalsScreen />;
}
