"use client";

import { useEffect } from "react";
import { countVisit } from "@/lib/api/visits";

/** Counts that this business's public page was opened, once each time it opens. */
export function useVisit(businessId: string | undefined) {
  useEffect(() => {
    if (businessId) void countVisit(businessId);
  }, [businessId]);
}
