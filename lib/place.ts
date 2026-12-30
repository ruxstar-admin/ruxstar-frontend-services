import { useSyncExternalStore } from "react";

/** Where someone wants to browse, kept in this browser. `pincode` only when they typed one. */
export interface Place {
  city: string;
  pincode: string | null;
}

const KEY = "ruxstar.place";
const listeners = new Set<() => void>();
let place: Place | null | undefined;

function read(): Place | null {
  if (place !== undefined) return place;
  place = null;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Place> | null;
    if (saved && typeof saved.city === "string" && saved.city.length >= 2) place = { city: saved.city, pincode: typeof saved.pincode === "string" ? saved.pincode : null };
  } catch {
    // Private browsing can refuse storage; the place still works for this visit.
  }
  return place;
}

export function setPlace(next: Place | null) {
  place = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // As above.
  }
  listeners.forEach((tell) => tell());
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
};

/** The chosen place, null for all cities, undefined until the browser is read. */
export const usePlace = (): Place | null | undefined => useSyncExternalStore<Place | null | undefined>(subscribe, read, () => undefined);

export const isPin = (text: string) => /^[1-9]\d{5}$/.test(text);
