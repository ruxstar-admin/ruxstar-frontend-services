"use client";

import { useState } from "react";
import { Button, Input, Segmented } from "@/components/ui";
import events from "@/components/events/events.module.css";
import { automaticNote, automaticText, NO_PARCEL, PARCEL_ASK, parcelOf, parcelProblem, SELF_STAFF, sendingText, WHO_DELIVERS, type Parcel, type ParcelText, type Sending } from "@/lib/sending";
import styles from "./order.module.css";

/** Self staff or Automatic, in a shop's delivery settings. Same as the app. */
export function WhoDelivers({ own, onChange, grocery = false }: { own: boolean; onChange: (own: boolean) => void; grocery?: boolean }) {
  const automatic = automaticText(grocery);
  return (
    <div className={styles.choices}>
      <strong>{WHO_DELIVERS}</strong>
      <Segmented
        label={WHO_DELIVERS}
        value={own ? "own" : "automatic"}
        onChange={(v) => onChange(v === "own")}
        options={[
          { value: "own", label: SELF_STAFF.title },
          { value: "automatic", label: automatic.title },
        ]}
      />
      <p className={styles.small}>{own ? SELF_STAFF.line : automatic.line}</p>
      {!own && <p className={styles.small}>{automaticNote(grocery)}</p>}
    </div>
  );
}

interface ParcelFormProps {
  busy: boolean;
  submit: string;
  /** Going on without the weight and size; no courier can be booked then. */
  skip?: { label: string; onSkip: () => void };
  onSubmit: (parcel: Parcel) => void;
  onCancel: () => void;
}

/** The packed parcel's weight and size, for a courier's price. */
export function ParcelForm({ busy, submit, skip, onSubmit, onCancel }: ParcelFormProps) {
  const [text, setText] = useState<ParcelText>(NO_PARCEL);
  const [problem, setProblem] = useState<string | null>(null);
  const field = (key: keyof ParcelText, label: string) => (
    <Input
      label={label}
      inputMode="numeric"
      maxLength={5}
      autoComplete="off"
      value={text[key]}
      onChange={(e) => {
        setText((t) => ({ ...t, [key]: e.target.value.replace(/\D/g, "") }));
        setProblem(null);
      }}
    />
  );
  return (
    <form
      className={`${styles.news} ${styles.picker}`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const wrong = parcelProblem(text);
        if (wrong) setProblem(wrong);
        else onSubmit(parcelOf(text));
      }}
    >
      <strong>Parcel weight and size</strong>
      <p className={styles.small}>{PARCEL_ASK}</p>
      {field("grams", "Weight (grams)")}
      {field("length", "Length (cm)")}
      {field("breadth", "Width (cm)")}
      {field("height", "Height (cm)")}
      {problem && (
        <p className={styles.error} role="alert">
          {problem}
        </p>
      )}
      <div className={styles.actions}>
        <Button type="submit" loading={busy}>
          {submit}
        </Button>
        {skip && (
          <Button variant="secondary" disabled={busy} onClick={skip.onSkip}>
            {skip.label}
          </Button>
        )}
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** How automatic delivery is getting on, with the courier's label to print. Same as the app. */
export function SendingCard({ sending }: { sending: Sending }) {
  const { title, line } = sendingText(sending);
  return (
    <div className={styles.news}>
      <strong>{title}</strong>
      <p className={styles.small}>{line}</p>
      {sending.courier?.canCancel && sending.courier.labelUrl && (
        <a href={sending.courier.labelUrl} target="_blank" rel="noopener noreferrer" className={events.textLink}>
          Print the label
        </a>
      )}
    </div>
  );
}
