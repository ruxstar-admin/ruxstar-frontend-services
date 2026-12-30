"use client";

import { useSyncExternalStore } from "react";
import type { Method, StoreSetup } from "@/lib/api/store-types";

const KEY = "ruxstar.method.v1";
const EVENT = "ruxstar-method";

function read(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Remembers delivery or pickup for a store, from its page to the cart and checkout. */
export function chooseMethod(storeId: string, method: Method) {
  try {
    window.localStorage.setItem(KEY, `${storeId}|${method}`);
  } catch {
    // Private windows can refuse storage; the store's usual way is used then.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** What was picked for this store, or its usual way; never one it doesn't offer. */
export function useMethod(storeId: string, setup: Pick<StoreSetup, "delivery" | "pickup"> | null): Method {
  const saved = useSyncExternalStore(subscribe, read, () => null);
  const [id, picked] = saved?.split("|") ?? [];
  if (id === storeId && picked === "pickup" && setup?.pickup !== false) return "pickup";
  if (id === storeId && picked === "delivery" && setup?.delivery !== false) return "delivery";
  return setup && !setup.delivery ? "pickup" : "delivery";
}
