"use client";

import type { ReactNode } from "react";
import { useMe } from "@/components/social/session";
import { VendorFrame } from "./VendorFrame";

/** A business's stock, orders and bookings: inside the vendor portal for vendors, on their own for people on its team. */
export function DeskFrame({ children }: { children: ReactNode }) {
  const me = useMe();
  // Wait for the session, so the page isn't drawn once without the menu and again with it.
  if (me === undefined) return null;
  return me?.roles.vendor ? <VendorFrame>{children}</VendorFrame> : children;
}
