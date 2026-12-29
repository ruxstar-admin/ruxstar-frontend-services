"use client";

import { useSyncExternalStore } from "react";

/** The college distances are measured from. */
export interface Campus {
  id: string;
  name: string;
}

const KEY = "ruxstar.stays.campus";
const listeners = new Set<() => void>();
let kept: { raw: string | null; campus: Campus | null } = { raw: null, campus: null };
/** Used when the browser doesn't allow storage. */
let memory: string | null = null;

function read(): Campus | null {
  let raw = memory;
  try {
    raw = window.sessionStorage.getItem(KEY) ?? memory;
  } catch {}
  if (raw !== kept.raw) {
    let campus: Campus | null = null;
    try {
      const v = JSON.parse(raw ?? "null") as Campus | null;
      if (v && /^[a-f0-9]{24}$/.test(v.id) && typeof v.name === "string") campus = { id: v.id, name: v.name };
    } catch {}
    kept = { raw, campus };
  }
  return kept.campus;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export function setCampus(campus: Campus | null) {
  memory = campus ? JSON.stringify(campus) : null;
  try {
    if (memory) window.sessionStorage.setItem(KEY, memory);
    else window.sessionStorage.removeItem(KEY);
  } catch {}
  for (const fn of listeners) fn();
}

/** The college picked on this visit, shared by the search and every property page. */
export const useCampus = () => useSyncExternalStore(subscribe, read, () => null);
