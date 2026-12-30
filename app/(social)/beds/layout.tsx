import type { ReactNode } from "react";
import { DeskFrame } from "@/components/vendor/DeskFrame";

export default function DeskLayout({ children }: { children: ReactNode }) {
  return <DeskFrame>{children}</DeskFrame>;
}
