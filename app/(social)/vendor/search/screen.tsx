"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { Icon, Input, type IconName } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { myBusinesses } from "@/lib/api/vendor";
import { vendorSearch, type Found } from "@/lib/api/vendor-dashboard";
import { foundHref, groupFound } from "@/lib/vendor-growth";
import styles from "@/components/vendor/vendor.module.css";

const ICON: Record<Found["kind"], IconName> = { order: "bag", booking: "calendar", product: "store", invoice: "receipt" };
const WAIT_MS = 300;

/** Finds an order, booking, product or invoice across the vendor's businesses. Same as the app. */
export function VendorSearchScreen({ q, business: first }: { q: string; business: string }) {
  const [text, setText] = useState(q);
  const [business, setBusiness] = useState(first);
  const [asked, setAsked] = useState(q.trim());
  const businesses = useLoad(myBusinesses);
  const found = useLoad(async () => ({ asked, list: asked ? await vendorSearch(asked, business || undefined) : [] }), `${asked}|${business}`);

  useEffect(() => {
    const timer = setTimeout(() => setAsked(text.trim()), WAIT_MS);
    return () => clearTimeout(timer);
  }, [text]);

  // Kept in the address, so Back from a result shows the same search.
  useEffect(() => {
    const query = new URLSearchParams({ ...(asked ? { q: asked } : {}), ...(business ? { business } : {}) });
    window.history.replaceState(null, "", `/vendor/search${query.size ? `?${query}` : ""}`);
  }, [asked, business]);

  const ready = found.data?.asked === asked ? found.data.list : null;

  return (
    <div className={styles.page}>
      <Back href="/vendor">Dashboard</Back>
      <h1 className={styles.title}>Search</h1>
      <Input
        label="Order number, customer, product or invoice"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={60}
        autoFocus
        autoComplete="off"
        placeholder="For example: #90000013"
      />
      {(businesses.data?.length ?? 0) > 1 && (
        <FilterRow label="Which business">
          <FilterSelect
            label="Business"
            value={business}
            options={[{ value: "", label: "All businesses" }, ...businesses.data!.map((b) => ({ value: b.id, label: b.name }))]}
            onChange={setBusiness}
          />
        </FilterRow>
      )}
      <div aria-live="polite" className={styles.page}>
        {!asked ? null : found.error ? (
          <Failed error={found.error} onRetry={found.reload} />
        ) : !ready ? (
          <Loading rows={2} />
        ) : ready.length === 0 ? (
          <p className={styles.muted}>{`Nothing found for “${asked}”.`}</p>
        ) : (
          groupFound(ready).map(({ title, items }) => (
            <section key={title + items[0]!.businessId}>
              <h2 className={styles.overline}>{title}</h2>
              <ul className={styles.rows}>
                {items.map((f) => (
                  <li key={`${f.kind}:${f.id}`}>
                    <Link href={foundHref(f)} className={styles.row}>
                      <Icon name={ICON[f.kind]} size={20} />
                      <span className={styles.rowText}>
                        <span className={styles.rowTitle}>{f.title}</span>
                        <span className={styles.rowLine}>{f.detail}</span>
                      </span>
                      <Icon name="chevron-right" size={18} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
