"use client";

import { useEffect, useState } from "react";
import { Failed, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Skeleton, Tag } from "@/components/ui";
import { courierPrices, type CourierPrices as Prices, type DeliveryKind } from "@/lib/api/admin";
import type { Parcel } from "@/lib/api/orders";
import { money } from "@/lib/api/shops";
import { bookText, offerLine, offerTags, PRICES_NOTE } from "@/lib/deliveries";

interface CourierPricesProps {
  kind: DeliveryKind;
  id: string;
  parcel?: Parcel;
  busy: boolean;
  onBook: (offer: Prices["offers"][number]) => void;
  onCancel: () => void;
}

/** Each courier's price for the parcel now, best first; the team picks one and books it. Same as the app. */
export function CourierPrices({ kind, id, parcel, busy, onBook, onCancel }: CourierPricesProps) {
  const onSignedOut = useOnSignedOut();
  const [prices, setPrices] = useState<Prices | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    courierPrices(kind, id, parcel).then(
      (next) => {
        if (!live) return;
        setPrices(next);
        setPicked(next.offers.find((o) => o.affordable)?.id ?? null);
      },
      (err) => live && !onSignedOut(err) && setError(err),
    );
    return () => {
      live = false;
    };
  }, [kind, id, parcel, attempt, onSignedOut]);

  if (error)
    return (
      <>
        <Failed
          error={error}
          onRetry={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
        <div className={styles.actions}>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </>
    );
  if (!prices) return <Skeleton height={180} radius={12} />;

  const chosen = prices.offers.find((o) => o.id === picked);
  return (
    <div className={styles.reason}>
      <p className={styles.muted}>{`${PRICES_NOTE} The charge comes out of the shop’s share, which can cover up to ${money(prices.left)}.`}</p>
      <ul className={styles.list} role="radiogroup" aria-label="Couriers">
        {prices.offers.map((o) => (
          <li key={o.id} className={styles.item}>
            <label className={styles.row} data-disabled={!o.affordable || undefined}>
              <input type="radio" name={`courier-${id}`} checked={picked === o.id} disabled={!o.affordable || busy} onChange={() => setPicked(o.id)} />
              <span className={styles.whoRow}>
                <span className={styles.name}>{`${o.name} · ${money(o.charge)}`}</span>
                <span className={`${styles.muted} ${styles.line}`}>{offerLine(o)}</span>
              </span>
              {offerTags(o).map((t) => (
                <Tag key={t} tone="neutral">
                  {t}
                </Tag>
              ))}
            </label>
          </li>
        ))}
      </ul>
      <div className={styles.actions}>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button loading={busy} disabled={!chosen} onClick={() => chosen && onBook(chosen)}>
          {chosen ? bookText(chosen) : "Pick a courier"}
        </Button>
      </div>
    </div>
  );
}
