"use client";

import { useCallback, useEffect, useState } from "react";
import { useMe } from "@/components/social/session";

const keyOf = (userId: string) => `ruxstar_vendor_business:${userId}`;

function read(key: string) {
  try {
    return localStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

function write(key: string, id: string | undefined) {
  try {
    if (id) localStorage.setItem(key, id);
    else localStorage.removeItem(key);
  } catch {
    // Private windows can refuse storage; the choice then lasts for this page.
  }
}

/**
 * The business the vendor is looking at, remembered per person; undefined is all of them. Once `businesses` has loaded,
 * a remembered one that is no longer theirs goes back to all.
 */
export function useBusinessChoice(businesses: { id: string }[] | null) {
  const me = useMe();
  const key = keyOf(me?.id ?? "");
  const [picked, setPicked] = useState(() => read(key));
  const gone = !!picked && !!businesses && !businesses.some((b) => b.id === picked);

  useEffect(() => {
    if (gone) write(key, undefined);
  }, [gone, key]);

  const choose = useCallback(
    (id: string | undefined) => {
      write(key, id);
      setPicked(id);
    },
    [key],
  );
  return [gone ? undefined : picked, choose] as const;
}
