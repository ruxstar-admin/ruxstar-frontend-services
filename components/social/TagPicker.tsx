"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import vendor from "@/components/vendor/vendor.module.css";
import { ratingShort } from "@/lib/api/reviews";
import { businessOffers, type Offer, type OfferAction } from "@/lib/api/social";
import { OFFER_ACTION, offerPrice } from "@/lib/listings";
import styles from "./PostCard.module.css";

export interface PickedTag {
  offer: Offer;
  action: OfferAction;
}

/** Tags one thing the business sells now, with the one button its post shows, and previews both. */
export function TagPicker({ businessId, business, value, onChange }: { businessId: string; business?: string; value: PickedTag | null; onChange: (tag: PickedTag | null) => void }) {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const offers = useLoad(() => businessOffers(businessId, q), q);
  useEffect(() => {
    const wait = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(wait);
  }, [text]);

  if (value) {
    const { offer } = value;
    return (
      <div className={styles.tagged}>
        <div className={styles.offerItem}>
          <span className={styles.offerPhoto}>{offer.photo ? <img src={offer.photo.url} alt="" /> : <Icon name="bag" size={24} />}</span>
          <span className={styles.offerText}>
            <strong>{offer.title}</strong>
            <span>{[business, offerPrice(offer)].filter(Boolean).join(" · ")}</span>
            <span className={styles.offerNote}>{[offer.available ? "Available now" : offer.whyNot, offer.rating.count > 0 && `★ ${ratingShort(offer.rating)}`].filter(Boolean).join(" · ")}</span>
          </span>
          <button type="button" className={styles.tagRemove} aria-label={`Remove ${offer.title}`} onClick={() => onChange(null)}>
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className={vendor.chips} role="group" aria-label="Button on the post">
          {offer.actions.map((a) => (
            <button key={a} type="button" className={vendor.chip} aria-pressed={a === value.action} onClick={() => onChange({ offer, action: a })}>
              {OFFER_ACTION[a]}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const items = offers.data ?? [];
  return (
    <details className={styles.tagPicker}>
      <summary>Tag a product or service (optional)</summary>
      <input type="search" className={vendor.select} value={text} maxLength={60} placeholder="Search what you sell" aria-label="Search what you sell" onChange={(e) => setText(e.target.value)} />
      {offers.data && items.length === 0 && <p>{q ? "Nothing matches." : "This business has nothing on sale yet."}</p>}
      <ul>
        {items.map((offer) => (
          <li key={offer.id}>
            <button type="button" onClick={() => onChange({ offer, action: offer.actions[0]! })}>
              <strong>{offer.title}</strong>
              <span>{[offerPrice(offer), !offer.available && offer.whyNot].filter(Boolean).join(" · ")}</span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
