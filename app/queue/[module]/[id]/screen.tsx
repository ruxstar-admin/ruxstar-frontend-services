"use client";

import { useCallback, useEffect, useState } from "react";
import { useLive } from "@/components/appointments/TokenBox";
import { placeQueue, type ApptModule, type PlaceQueue } from "@/lib/api/appointments";
import styles from "./queue.module.css";

/** A TV or tablet for the waiting room: the number each person is seeing. Numbers only, never names of customers. */
export function WaitingScreen({ module, id }: { module: ApptModule; id: string }) {
  const [queue, setQueue] = useState<PlaceQueue | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(
    () =>
      void placeQueue(module, id).then(
        (q) => {
          setQueue(q);
          setFailed(false);
        },
        () => setFailed(true),
      ),
    [module, id],
  );
  useLive(load);

  // Keeps the screen on where the browser allows it.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | undefined;
    let gone = false;
    const hold = () => {
      if (document.visibilityState !== "visible") return;
      void navigator.wakeLock?.request("screen").then(
        (l) => (gone ? void l.release() : (lock = l)),
        () => undefined,
      );
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release().catch(() => undefined);
    };
  }, []);

  return (
    <main className={styles.page}>
      <h1 className={styles.place}>{queue?.place.name ?? "Today’s tokens"}</h1>
      {failed && <p className={styles.note}>{queue ? "Offline. These numbers may be old." : "This queue can’t be shown right now."}</p>}
      <ul className={styles.list} aria-live="polite">
        {queue?.queues.map((q) => (
          <li key={q.staff.id} className={styles.card}>
            <span className={styles.staff}>{q.staff.name}</span>
            <span className={styles.label}>Now seeing</span>
            <strong className={styles.number}>{q.current ?? "–"}</strong>
            <span className={styles.note}>{q.paused ? `On hold: ${q.paused}` : `${q.waiting} waiting`}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
