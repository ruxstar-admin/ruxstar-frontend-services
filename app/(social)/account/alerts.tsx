"use client";

import { useState } from "react";
import { Button, Skeleton, Switch, useToast } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { formError, isSignedOut } from "@/lib/api/account";
import { alertPreferences, setAlert, type AlertKind } from "@/lib/api/social";
import styles from "./account.module.css";

const KINDS: { kind: AlertKind; label: string; line: string }[] = [
  { kind: "community", label: "Community updates", line: "Announcements and news from your colleges, clubs and communities." },
  { kind: "messages", label: "Messages", line: "New messages in your chats." },
  { kind: "offers", label: "New posts and offers", line: "From people and shops you follow." },
];

/** Which alerts the phone app may show. Orders stay on. */
export function AlertsPanel({ onSignedOut }: { onSignedOut: () => void }) {
  const toast = useToast();
  const { data, setData, error, reload } = useLoad(() => alertPreferences());
  const [saving, setSaving] = useState<AlertKind | null>(null);

  const change = async (kind: AlertKind, on: boolean) => {
    if (!data) return;
    const before = data;
    setData({ ...data, [kind]: on });
    setSaving(kind);
    try {
      setData(await setAlert(kind, on));
    } catch (err) {
      setData(before);
      if (isSignedOut(err)) return onSignedOut();
      toast(formError(err).message, "danger");
    } finally {
      setSaving(null);
    }
  };

  if (error && !data) {
    return (
      <div className={styles.panel} role="alert">
        <p className={styles.muted}>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (!data) return <Skeleton height={220} radius={16} />;
  return (
    <div className={styles.panel}>
      {KINDS.map((k) => (
        <Switch key={k.kind} checked={data[k.kind]} disabled={saving !== null} onChange={(on) => void change(k.kind, on)} description={k.line}>
          {k.label}
        </Switch>
      ))}
      <Switch checked disabled onChange={() => undefined} description="Orders, bookings, payments and account notices. Always on.">
        Orders and bookings
      </Switch>
    </div>
  );
}
