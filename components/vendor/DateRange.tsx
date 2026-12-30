"use client";

import { Button, Input } from "@/components/ui";
import styles from "./vendor.module.css";

export interface Days {
  from?: string;
  to?: string;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A day from the address bar, or nothing when it isn't one. */
export const dayParam = (value: string | null) => (value && DAY.test(value) && !Number.isNaN(Date.parse(value)) ? value : undefined);

export const reversed = ({ from, to }: Days) => !!from && !!to && from > to;

/** Two days, both included, in India time. Same as the app's. */
export function DateRange({ from, to, onChange }: Days & { onChange: (days: Days) => void }) {
  return (
    <div className={styles.dateRange} role="group" aria-label="Dates, India time">
      <Input label="From" type="date" value={from ?? ""} onChange={(e) => onChange({ from: e.target.value || undefined, to })} />
      <Input
        label="To"
        type="date"
        value={to ?? ""}
        error={reversed({ from, to }) ? "The end date is before the start date." : undefined}
        onChange={(e) => onChange({ from, to: e.target.value || undefined })}
      />
      {(from || to) && (
        <Button variant="secondary" onClick={() => onChange({})}>
          Clear dates
        </Button>
      )}
    </div>
  );
}
