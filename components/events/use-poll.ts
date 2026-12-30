import { useEffect } from "react";

/** Runs `load` every `ms` while the page is on screen. */
export function usePoll(load: () => void, ms: number) {
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && load(), ms);
    return () => clearInterval(timer);
  }, [load, ms]);
}
