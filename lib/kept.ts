import { useState } from "react";

/** Filters as they were left, for this visit, so coming back from a page finds them again. */
const kept = new Map<string, unknown>();

export function useKept<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : initial));
  const set = (next: T | ((now: T) => T)) =>
    setValue((now) => {
      const after = typeof next === "function" ? (next as (now: T) => T)(now) : next;
      kept.set(key, after);
      return after;
    });
  return [value, set] as const;
}
