"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui";
import { useMe } from "@/components/social/session";
import { useActionKey } from "@/components/turf/desk";
import { formError } from "@/lib/api/account";
import { cancelToken, myTokens, placeQueue, takeToken, type ApptModule, type MyToken, type PlaceQueue } from "@/lib/api/appointments";
import { placeHref, WORDS } from "@/lib/appointments";
import { EMERGENCY_TEXT, headText, myTokenText, QUEUE_REFRESH_MS } from "@/lib/queue";
import order from "@/components/shop/order.module.css";
import styles from "@/components/turf/turf.module.css";

/** Runs `load` now, every 20 seconds while the tab is open, and when you come back to it. */
export function useLive(load: () => void) {
  useEffect(() => {
    load();
    const run = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", run);
    const tick = setInterval(run, QUEUE_REFRESH_MS);
    return () => {
      document.removeEventListener("visibilitychange", run);
      clearInterval(tick);
    };
  }, [load]);
}

function TokenCard({ module, token, showPlace, onChange }: { module: ApptModule; token: MyToken; showPlace?: boolean; onChange: () => void }) {
  const key = useActionKey();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const giveUp = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await cancelToken(module, token.id, key.keyFor(token.id));
      key.settle();
      onChange();
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={order.news} role="status">
      <strong>{`Your token: ${token.number}`}</strong>
      <span className={order.small}>
        {showPlace ? <Link href={placeHref(module, token.place.id)}>{`${token.staff.name} at ${token.place.name}`}</Link> : `With ${token.staff.name}`}
      </span>
      <span>{myTokenText(token)}</span>
      <span className={order.small}>{token.current ? `Now seeing ${token.current}` : "Nobody called yet"}</span>
      {token.paused && <span className={order.small}>{`On hold: ${token.paused}`}</span>}
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      {token.status !== "called" && (
        <div className={order.actions}>
          <Button variant="ghost" loading={busy} onClick={() => void giveUp()}>
            Give up this token
          </Button>
        </div>
      )}
    </div>
  );
}

/** Your tokens for today, on Your appointments. Nothing when you have none. */
export function MyTokens({ module }: { module: ApptModule }) {
  const [tokens, setTokens] = useState<MyToken[]>([]);
  const load = useCallback(() => void myTokens(module).then(setTokens, () => undefined), [module]);
  useLive(load);
  return tokens.map((t) => <TokenCard key={t.id} module={module} token={t} showPlace onChange={load} />);
}

/** Today's queues at a place, and taking a token. Shown when the place gives tokens online or has a queue going. Same as the app. */
export function TokenBox({ module, placeId, own }: { module: ApptModule; placeId: string; own: boolean }) {
  const me = useMe();
  const words = WORDS[module];
  const [queue, setQueue] = useState<PlaceQueue | null>(null);
  const [mine, setMine] = useState<MyToken[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const load = useCallback(() => {
    void placeQueue(module, placeId).then(setQueue, () => undefined);
    if (me) void myTokens(module).then((all) => setMine(all.filter((t) => t.place.id === placeId)), () => undefined);
  }, [module, placeId, me]);
  useLive(load);

  if (!queue || (!queue.online && !mine.length && queue.queues.every((q) => !q.waiting && !q.current))) return null;
  const take = async (staffId: string) => {
    setBusy(staffId);
    setFailure(null);
    try {
      await takeToken(module, placeId, staffId, key.keyFor(staffId));
      key.settle();
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(null);
      load();
    }
  };
  return (
    <section className={order.section}>
      <h2 className={order.overline}>Today’s tokens</h2>
      {mine.map((t) => (
        <TokenCard key={t.id} module={module} token={t} onChange={load} />
      ))}
      <ul className={styles.courts}>
        {queue.queues.map((q) => (
          <li key={q.staff.id} className={styles.court}>
            <div className={styles.courtHead}>
              <span className={styles.courtName}>{q.staff.name}</span>
            </div>
            <span className={order.small}>{headText(q)}</span>
            {q.paused && <span className={order.small}>{`On hold: ${q.paused}`}</span>}
            {own || mine.some((t) => t.staff.id === q.staff.id) ? null : q.canTake ? (
              <div>
                {me === null ? (
                  <ButtonLink href={`/signin?next=${encodeURIComponent(placeHref(module, placeId))}`} variant="secondary">
                    Sign in to take a token
                  </ButtonLink>
                ) : (
                  <Button variant="secondary" loading={busy === q.staff.id} disabled={!me || busy !== null} onClick={() => void take(q.staff.id)}>
                    Take a token
                  </Button>
                )}
              </div>
            ) : (
              <span className={order.faint}>{q.whyNot}</span>
            )}
          </li>
        ))}
      </ul>
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <p className={order.faint}>{`Tokens are free and for today only. Pay at the ${words.place}. Waiting times are rough.`}</p>
      {module === "clinic" && <p className={order.small}>{EMERGENCY_TEXT}</p>}
    </section>
  );
}
