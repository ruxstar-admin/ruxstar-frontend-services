"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Icon, Tag, useToast } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import {
  AMBASSADOR_STATUS,
  applyAmbassador,
  myAmbassadorApplications,
  PITCH_MAX,
  PITCH_MIN,
  POSITION_LABEL,
  POSITIONS,
  withdrawAmbassador,
  type AmbassadorApplication,
  type AmbassadorPosition,
} from "@/lib/api/colleges";
import type { Community } from "@/lib/api/communities";
import { ago, exact } from "@/lib/time";
import menu from "@/components/social/PostCard.module.css";
import social from "@/components/social/social.module.css";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./communities.module.css";

function ApplyForm({ community: c, onSent, onCancel }: { community: Community; onSent: (a: AmbassadorApplication) => void; onCancel: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const taken = new Set(c.ambassadors.map((a) => a.position));
  const open = POSITIONS.filter((p) => !taken.has(p.value));
  const [position, setPosition] = useState<AmbassadorPosition | null>(open[0]?.value ?? null);
  const [pitch, setPitch] = useState("");
  const [busy, setBusy] = useState(false);
  const short = pitch.trim().length < PITCH_MIN;

  const send = async () => {
    if (!position || short || busy) return;
    setBusy(true);
    try {
      const sent = await applyAmbassador(c.college!.institutionId, { position, pitch: pitch.trim() });
      toast("Sent. Its representatives can back you, and Ruxstar decides.", "success");
      onSent(sent);
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  if (!open.length) return <p className={styles.note}>Every position is taken for now.</p>;
  return (
    <form
      className={styles.panel}
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <div className={styles.form}>
        <div className={vendor.field}>
          <span className={vendor.label}>Position</span>
          <div className={vendor.chips} role="group" aria-label="Position">
            {open.map((p) => (
              <button key={p.value} type="button" className={vendor.chip} aria-pressed={position === p.value} onClick={() => setPosition(p.value)}>
                {p.label}
              </button>
            ))}
          </div>
          {position && <p className={vendor.faint}>{POSITIONS.find((p) => p.value === position)?.line}</p>}
        </div>
        <TextArea
          label="Why you?"
          value={pitch}
          max={PITCH_MAX}
          placeholder="What you'd do in this role, and what you've done before."
          error={pitch && short ? `At least ${PITCH_MIN} characters.` : undefined}
          onChange={setPitch}
        />
        <div className={menu.confirmActions}>
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!position || short}>
            Apply
          </Button>
        </div>
      </div>
    </form>
  );
}

/** A linked student's applications, and applying once none is open. */
function MyApplications({ community: c }: { community: Community }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const institutionId = c.college!.institutionId;
  const { data, setData } = useLoad(() => myAmbassadorApplications(institutionId), institutionId);
  const [applying, setApplying] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!data) return null;
  const open = data.find((a) => a.status === "applied");
  const holding = data.find((a) => a.status === "approved");

  const withdraw = async () => {
    setBusy(true);
    try {
      const after = await withdrawAmbassador(institutionId);
      setData((list) => (list ?? []).map((a) => (a.id === after.id ? after : a)));
      toast("Application withdrawn.");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {applying ? (
        <ApplyForm
          community={c}
          onCancel={() => setApplying(false)}
          onSent={(a) => {
            setApplying(false);
            setData((list) => [a, ...(list ?? [])]);
          }}
        />
      ) : (
        !open &&
        !holding &&
        c.college?.status === "verified" && (
          <div>
            <Button variant="secondary" onClick={() => setApplying(true)} icon={<Icon name="plus" size={18} />}>
              Become an ambassador
            </Button>
          </div>
        )
      )}
      {data.length > 0 && (
        <ul className={social.rows} aria-label="Your applications">
          {data.map((a) => (
            <li key={a.id} className={vendor.row}>
              <span className={vendor.rowText}>
                <span className={vendor.rowTitle}>{POSITION_LABEL[a.position]}</span>
                <span className={vendor.muted} title={exact(a.createdAt)}>
                  {`You applied ${ago(a.createdAt)}`}
                  {a.endorsements.length > 0 && ` · backed by ${a.endorsements.map((e) => e.user.name).join(", ")}`}
                  {a.reason && ` · ${a.reason}`}
                </span>
              </span>
              <Tag tone={AMBASSADOR_STATUS[a.status].tone}>{AMBASSADOR_STATUS[a.status].label}</Tag>
              {a.status === "applied" && (
                <Button variant="ghost" loading={busy} onClick={() => void withdraw()}>
                  Withdraw
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** A college's campus ambassadors, and for its linked students, applying to be one. */
export function CampusAmbassadors({ community: c }: { community: Community }) {
  const student = c.college?.me.student === "active" && c.college.me.representative !== "verified";
  if (!c.college || (!c.ambassadors.length && !student)) return null;
  return (
    <section className={styles.form} aria-labelledby="ambassadors">
      <h2 id="ambassadors" className={social.section}>
        Campus ambassadors
      </h2>
      {c.ambassadors.length ? (
        <ul className={social.rows}>
          {c.ambassadors.map((a) => (
            <li key={a.position}>
              <Link href={`/u/${a.user.username ?? a.user.id}`} className={vendor.row}>
                <Avatar name={a.user.name} url={a.user.avatarUrl} size={44} />
                <span className={vendor.rowText}>
                  <span className={vendor.rowTitle}>{a.user.name}</span>
                  <span className={vendor.muted}>{POSITION_LABEL[a.position]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.note}>No ambassadors yet.</p>
      )}
      {student && <MyApplications community={c} />}
    </section>
  );
}
