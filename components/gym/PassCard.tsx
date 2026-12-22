"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { QrCode } from "@/components/kyc/QrCode";
import { formError } from "@/lib/api/account";
import { membershipPass, type Pass } from "@/lib/api/gym";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";

/** Past `refreshIn`, the code showing has this long left; after that it's hidden until the new one comes. */
const GRACE_MS = 10_000;

/**
 * Today's pass: a signed code that lasts a minute, shown as a QR for the desk to scan. A new one is fetched `refreshIn`
 * seconds after each arrives (timed from arrival, not `expiresAt`, so a phone whose clock is off still refreshes on time),
 * and whenever the page comes back into view. A membership that doesn't cover today says why instead.
 */
export function PassCard({ id, gymName, onCheckedIn }: { id: string; gymName: string; onCheckedIn?: () => void }) {
  const [got, setGot] = useState<{ pass: Pass; at: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const loading = useRef(false);
  const wasIn = useRef(false);
  const told = useRef(onCheckedIn);

  useEffect(() => {
    told.current = onCheckedIn;
  });

  const load = useCallback(() => {
    if (loading.current) return;
    loading.current = true;
    membershipPass(id)
      .then(
        (pass) => {
          if (pass.checkedInToday && !wasIn.current) told.current?.();
          wasIn.current = pass.checkedInToday;
          setGot({ pass, at: Date.now() });
          setProblem(null);
        },
        (err: unknown) => {
          setGot(null);
          setProblem(formError(err).message);
        },
      )
      .finally(() => {
        loading.current = false;
        setNow(Date.now());
      });
  }, [id]);

  useEffect(() => {
    load();
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const onShow = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [load]);

  const refreshAt = got ? got.at + got.pass.refreshIn * 1000 : Infinity;
  const stale = now >= refreshAt + GRACE_MS;
  useEffect(() => {
    if (now >= refreshAt && document.visibilityState === "visible") load();
  }, [now, refreshAt, load]);

  if (problem) {
    return (
      <div className={events.pass} data-dim>
        <div className={events.noQr}>{problem}</div>
        <Button variant="ghost" icon={<Icon name="refresh" size={16} />} onClick={load}>
          Try again
        </Button>
      </div>
    );
  }
  return (
    <div className={events.pass} aria-live="polite">
      <span className={events.passName}>{gymName}</span>
      {got && !stale ? (
        <div className={events.qr}>
          <QrCode value={got.pass.code} size={224} label={`Your pass for ${gymName} today`} />
        </div>
      ) : (
        <div className={events.noQr}>{got ? "Getting a new code…" : "Loading your pass…"}</div>
      )}
      {got?.pass.checkedInToday ? (
        <strong>Checked in today</strong>
      ) : (
        <span className={order.small}>Show this at the desk. A new code comes every minute, so a screenshot won’t work.</span>
      )}
    </div>
  );
}
