"use client";

import { useState } from "react";
import { useOnSignedOut } from "@/components/social/session";
import { useToast } from "@/components/ui";
import { Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { getInterests, setInterests, type Interest } from "@/lib/api/social";
import social from "@/components/social/social.module.css";
import vendor from "@/components/vendor/vendor.module.css";

/** What to see more of in For you. Every tap is saved. Same as the app. */
export function InterestsScreen() {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const { data, error, reload } = useLoad(() => getInterests());
  const [changed, setChanged] = useState<Interest[] | null>(null);
  const [saving, setSaving] = useState(false);
  const picked = changed ?? data?.picked ?? [];

  const toggle = async (key: Interest) => {
    if (saving) return;
    const before = picked;
    const next = before.includes(key) ? before.filter((k) => k !== key) : [...before, key];
    setChanged(next);
    setSaving(true);
    try {
      setChanged((await setInterests(next)).picked);
    } catch (err) {
      setChanged(before);
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={social.column}>
      <h1 className={vendor.title}>Your interests</h1>
      <p className={vendor.muted}>Pick what you like, and posts about it come higher in For you. Only you can see this.</p>
      {error && !data ? (
        <Failed error={error} onRetry={reload} />
      ) : !data ? (
        <Loading rows={2} />
      ) : (
        <div className={vendor.chips} role="group" aria-label="Interests">
          {data.options.map((o) => (
            <button key={o.key} type="button" className={vendor.chip} aria-pressed={picked.includes(o.key)} onClick={() => void toggle(o.key)}>
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
