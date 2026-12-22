"use client";

import { useId } from "react";
import { QUARTER_HOURS } from "@/lib/halls";
import vendor from "@/components/vendor/vendor.module.css";

/** A labelled quarter-hour picker; `end` offers midnight and not the first 00:00. */
export function ClockPick({ label, value, onChange, end, error }: { label: string; value: string; onChange: (value: string) => void; end?: boolean; error?: string }) {
  const id = useId();
  return (
    <div className={vendor.field}>
      <label htmlFor={id} className={vendor.label}>
        {label}
      </label>
      <select id={id} className={vendor.select} value={value} aria-invalid={error ? true : undefined} onChange={(e) => onChange(e.target.value)}>
        {(end ? QUARTER_HOURS.slice(1) : QUARTER_HOURS.slice(0, -1)).map((h) => (
          <option key={h.value} value={h.value}>
            {h.label}
          </option>
        ))}
      </select>
      {error && (
        <p className={vendor.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
