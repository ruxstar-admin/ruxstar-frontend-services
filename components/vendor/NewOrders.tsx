"use client";

import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui";
import { waitingOrders } from "@/lib/api/orders";
import { acceptWithin, newOrderTitle } from "@/lib/new-orders";
import { STORE_KIND } from "@/lib/store";
import styles from "./vendor.module.css";

type Waiting = Awaited<ReturnType<typeof waitingOrders>>[number];

const POLL_MS = 15_000;
const RING_MS = 30_000;
const SEEN = "ruxstar:rung-orders";

const seen = () => new Set((sessionStorage.getItem(SEEN) ?? "").split(","));
const hrefOf = (o: Waiting) => (o.kind === "print" ? `/vendor/orders/${o.id}` : STORE_KIND[o.kind].deskOrder(o.id));

/** Rings and flashes for a new paid order while the portal is open, once per order, for up to 30 seconds. Browsers stay silent until the first click on the page. */
export function NewOrders() {
  const [orders, setOrders] = useState<Waiting[]>([]);
  const [ringing, setRinging] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const sound = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let live = true;
    const look = () =>
      waitingOrders().then(
        (list) => {
          if (!live) return;
          setNow(Date.now());
          setOrders(list);
          const known = seen();
          const fresh = list.filter((o) => !known.has(o.id));
          if (fresh.length) {
            sessionStorage.setItem(SEEN, [...known, ...fresh.map((o) => o.id)].filter(Boolean).slice(-200).join(","));
            setRinging(true);
          }
          if (list.length === 0) setRinging(false);
        },
        () => undefined,
      );
    void look();
    const timer = setInterval(look, POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!ringing) return;
    const audio = (sound.current ??= new Audio("/sounds/new-order.wav"));
    audio.loop = true;
    audio.currentTime = 0;
    audio.play().catch(() => undefined);
    navigator.vibrate?.([600, 400, 600, 400, 600]);
    const stop = setTimeout(() => setRinging(false), RING_MS);
    return () => {
      clearTimeout(stop);
      audio.pause();
    };
  }, [ringing]);

  const first = orders[0];
  if (!first) return null;
  return (
    <div className={styles.newOrder} data-ringing={ringing || undefined} role="status">
      <div>
        <strong>{newOrderTitle(first, orders.length)}</strong>
        <p>{acceptWithin(first.acceptBy, now)}</p>
      </div>
      <div className={styles.newOrderActions}>
        {ringing && (
          <Button variant="ghost" onClick={() => setRinging(false)}>
            Stop sound
          </Button>
        )}
        <ButtonLink href={hrefOf(first)} onClick={() => setRinging(false)}>
          Open
        </ButtonLink>
      </div>
    </div>
  );
}
