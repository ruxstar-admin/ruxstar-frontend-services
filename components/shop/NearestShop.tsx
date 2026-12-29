"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { nearestShop, placeLine, type PodProduct } from "@/lib/api/shops";
import styles from "./order.module.css";

type Found = Awaited<ReturnType<typeof nearestShop>>;

const locate = () =>
  new Promise<{ lat: number; lng: number }>((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("This browser can’t share where you are. Pick a shop below instead."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: Math.round(p.coords.latitude * 1e4) / 1e4, lng: Math.round(p.coords.longitude * 1e4) / 1e4 }),
      () => reject(new Error("Couldn’t get your location. Allow location for this site, or pick a shop below.")),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  });

/** For a customer who doesn't mind which shop: Ruxstar finds the nearest open one that prints what they picked. Same as the app. */
export function NearestShop({ product }: { product: PodProduct | "" }) {
  const [found, setFound] = useState<Found | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const pick = async (product: PodProduct) => {
    setBusy(true);
    setProblem(null);
    let at;
    try {
      at = await locate();
    } catch (err) {
      setProblem((err as Error).message);
      return setBusy(false);
    }
    try {
      setFound(await nearestShop(product, at));
    } catch (err) {
      setProblem(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.news}>
      {found ? (
        <>
          <strong>{found.shop.name}</strong>
          <p className={styles.small}>{[placeLine(found.shop), `about ${found.km} km away`].filter(Boolean).join(" · ")}</p>
          <div className={styles.actions}>
            <ButtonLink href={`/b/${found.shop.id}/order?product=${product}`}>Order from this shop</ButtonLink>
          </div>
        </>
      ) : (
        <>
          <strong>Any shop is fine?</strong>
          <p className={styles.small} role={problem ? "alert" : undefined}>
            {problem ??
              (found === null
                ? "No open shop near you prints this right now. Pick a shop below."
                : product
                  ? "Ruxstar can pick the nearest open shop for you."
                  : "Choose what they print above, and Ruxstar can pick the nearest open shop for you.")}
          </p>
          {product && found === undefined && (
            <div className={styles.actions}>
              <Button variant="secondary" loading={busy} onClick={() => void pick(product)}>
                Let Ruxstar pick
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
