"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ButtonLink, Icon } from "@/components/ui";
import { ProductTile } from "@/components/store/cards";
import store from "@/components/store/store.module.css";
import { useLoad } from "@/components/vendor/use-load";
import vendor from "@/components/vendor/vendor.module.css";
import { businessOffers, userBusinesses } from "@/lib/api/social";
import { listingOf, OFFER_ACTION, offerHref, offerPrice } from "@/lib/listings";
import styles from "./PostCard.module.css";

type Business = Awaited<ReturnType<typeof userBusinesses>>[number];

function Items({ business }: { business: Business }) {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const wait = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(wait);
  }, [text]);
  const offers = useLoad(() => businessOffers(business.id, q), q);
  const items = offers.data ?? [];
  const page = listingOf(business);
  return (
    <>
      <div className={styles.shopBar}>
        <input type="search" className={vendor.select} value={text} maxLength={60} placeholder={`Search ${business.name}`} aria-label={`Search ${business.name}`} onChange={(e) => setText(e.target.value)} />
        {page && (
          <ButtonLink href={page.href} variant="secondary">
            Visit shop
          </ButtonLink>
        )}
      </div>
      {offers.error !== null && !offers.data ? (
        <p role="alert">Couldn&apos;t load what {business.name} sells. Refresh to try again.</p>
      ) : offers.data && items.length === 0 ? (
        <p>{q ? "Nothing matches." : "Nothing on sale right now."}</p>
      ) : (
        <div className={store.products}>
          {items.map((o) =>
            o.product ? (
              <ProductTile key={o.id} product={o.product} />
            ) : (
              <Link key={o.id} href={offerHref(business.module, o, o.actions[0])} className={styles.shopItem}>
                <span className={styles.shopPhoto}>{o.photo ? <img src={o.photo.url} alt="" loading="lazy" decoding="async" /> : <Icon name="bag" size={32} />}</span>
                <strong>{o.title}</strong>
                {offerPrice(o) && <span>{offerPrice(o)}</span>}
                <span className={styles.offerNote}>{o.available ? OFFER_ACTION[o.actions[0]!] : o.whyNot}</span>
              </Link>
            ),
          )}
        </div>
      )}
    </>
  );
}

/** What someone's open businesses sell, one business at a time, above their business posts. Organisers' events stay on their own page. */
export function ProfileShop({ ownerId }: { ownerId: string }) {
  const shops = useLoad(() => userBusinesses(ownerId), ownerId);
  const [picked, setPicked] = useState<string | null>(null);
  const list = (shops.data ?? []).filter((b) => b.module !== "events");
  const at = list.find((b) => b.id === picked) ?? list[0];
  if (!at) return null;
  return (
    <section className={styles.shop} aria-label="Products and services">
      {list.length > 1 ? (
        <div className={vendor.chips} role="group" aria-label="Business">
          {list.map((b) => (
            <button key={b.id} type="button" className={vendor.chip} aria-pressed={b.id === at.id} onClick={() => setPicked(b.id)}>
              {b.name}
            </button>
          ))}
        </div>
      ) : (
        <h2>{at.name}</h2>
      )}
      <Items key={at.id} business={at} />
    </section>
  );
}
