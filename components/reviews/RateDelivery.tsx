"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { STAR_WORDS } from "@/lib/api/reviews";
import { exact } from "@/lib/time";
import order from "@/components/shop/order.module.css";
import { StarPicker, Stars, TextAction } from "./Reviews";
import styles from "./reviews.module.css";

type Rated = { deliveryRating?: { stars: number; text: string | null } | null; rateDeliveryUntil?: string | null };

/** On a delivered order: how the delivery itself went, apart from reviews. Changeable for 30 days. The same as the app's. */
export function RateDelivery<T extends Rated>({ order: o, save, onSaved }: { order: T; save: (body: { stars: number; text: string | null }) => Promise<T>; onSaved: (next: T) => void }) {
  const given = o.deliveryRating ?? null;
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!given && !o.rateDeliveryUntil) return null;

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved(await save({ stars, text: text.trim() || null }));
      setStars(0);
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  if (given && !stars) {
    return (
      <div className={styles.rated}>
        <span className={styles.ratedText}>
          <strong>You rated the delivery</strong>
          <Stars value={given.stars} size={16} />
          {given.text && <span className={styles.muted}>{given.text}</span>}
        </span>
        {o.rateDeliveryUntil && (
          <TextAction
            onClick={() => {
              setStars(given.stars);
              setText(given.text ?? "");
            }}
          >
            Change
          </TextAction>
        )}
      </div>
    );
  }
  return (
    <div className={styles.ask}>
      <strong>Rate the delivery</strong>
      <p className={styles.muted}>How did it reach you? Only Ruxstar sees this. It isn’t a review of the shop.</p>
      <StarPicker value={stars} onChange={setStars} disabled={busy} />
      {stars > 0 && (
        <>
          <span className={styles.muted}>{STAR_WORDS[stars]}</span>
          <textarea className={order.textarea} aria-label="Anything to add (optional)" placeholder="On time, careful with the parcel, easy to reach" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
          <div className={order.actions}>
            <Button loading={busy} onClick={() => void send()}>
              Send rating
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setStars(0)}>
              Not now
            </Button>
          </div>
        </>
      )}
      {error && (
        <p className={order.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
