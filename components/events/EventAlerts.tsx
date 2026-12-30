"use client";

import { useState } from "react";
import { useMe, useSignInFirst } from "@/components/social/session";
import { Button, Icon, Input } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { addEventAlert, eventAlerts, removeEventAlert } from "@/lib/api/events";
import order from "@/components/shop/order.module.css";
import styles from "./events.module.css";

function Alerts({ city: startCity }: { city: string }) {
  const { data, setData } = useLoad(() => eventAlerts());
  const [city, setCity] = useState(startCity);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setBusy(false);
    }
  };
  const add = () =>
    run(async () => {
      const added = await addEventAlert(city.trim());
      setData([...(data ?? []).filter((a) => a.id !== added.id), added]);
    });
  const remove = (id: string) =>
    run(async () => {
      await removeEventAlert(id);
      setData((data ?? []).filter((a) => a.id !== id));
    });

  return (
    <section className={order.news} aria-label="Event alerts">
      <strong>Tell me about new events</strong>
      {data?.map((a) => (
        <div key={a.id} className={styles.duty}>
          <span>{`We’ll tell you when an event goes on sale in ${a.city}.`}</span>
          <Button variant="ghost" disabled={busy} onClick={() => void remove(a.id)} aria-label={`Stop alerts for ${a.city}`}>
            Stop
          </Button>
        </div>
      ))}
      <form
        className={styles.lookup}
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <Input label="City" value={city} maxLength={60} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Hyderabad" autoComplete="address-level2" error={error ?? undefined} />
        <Button type="submit" loading={busy} disabled={city.trim().length < 2} icon={<Icon name="bell" size={16} />}>
          Notify me
        </Button>
      </form>
    </section>
  );
}

/** Alerts by city, for when nothing is on: opt in, and stop at any time. Same as the app. */
export function EventAlerts() {
  const me = useMe();
  const signIn = useSignInFirst();
  if (me === undefined) return null;
  if (me === null)
    return (
      <Button variant="secondary" icon={<Icon name="bell" size={16} />} onClick={signIn}>
        Sign in to get event alerts
      </Button>
    );
  return <Alerts city={me.city ?? ""} />;
}
