"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { money } from "@/lib/api/shops";
import { postStats } from "@/lib/api/social";
import { useOnSignedOut } from "./session";
import styles from "./PostCard.module.css";

type Stats = Awaited<ReturnType<typeof postStats>>;

/** What the vendor's own post led to, loaded when they ask. */
export function PostResults({ postId }: { postId: string }) {
  const onSignedOut = useOnSignedOut();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true);
    setError(null);
    try {
      setStats(await postStats(postId));
    } catch (err) {
      if (!onSignedOut(err)) setError(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  if (!stats) {
    return (
      <div className={styles.results}>
        <Button variant="secondary" loading={busy} onClick={load}>
          See results
        </Button>
        {error && <p role="alert">{error}</p>}
      </div>
    );
  }
  const facts = [
    ["People who saw it", String(stats.views)],
    ["Item opened", String(stats.productClicks)],
    ["Shop visits", String(stats.shopVisits)],
    ["Orders", String(stats.orders)],
    ["Opened, then bought", stats.conversion === null ? "–" : `${stats.conversion}%`],
    ["You earned", money(stats.earned)],
  ];
  return (
    <div className={styles.results}>
      <dl className={styles.facts}>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>Orders are counted when someone buys from this business within 7 days of opening it from this post. Each counts for the last post they opened. Full refunds aren&apos;t counted, and the amount is your share after refunds.</p>
    </div>
  );
}
