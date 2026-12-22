"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useCan } from "@/components/admin/AdminFrame";
import { Fact, ReasonForm, date, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Icon, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { rejectRep, revokeRep, verifyRep, type ConsoleRep } from "@/lib/api/institutions";
import { STATUS_LABEL } from "@/lib/institutions";

type Action = "verify" | "reject" | "revoke";

const DONE: Record<Action, string> = {
  verify: "verified. They can manage the institution now and were told.",
  reject: "turned down. They were told why and can send their proof again.",
  revoke: "no longer represents the institution. They were told why.",
};

/** A representative's proof for the Ruxstar team, and verifying, turning down or revoking them. */
export function RepDetail({ rep, showInstitution, onChanged }: { rep: ConsoleRep; showInstitution?: boolean; onChanged: (next: ConsoleRep) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("institutions.manage");
  const [asking, setAsking] = useState<"reject" | "revoke" | null>(null);
  const [busy, setBusy] = useState<Action | null>(null);
  const keys = useRef<Record<Action, string>>({ verify: newIdempotencyKey(), reject: newIdempotencyKey(), revoke: newIdempotencyKey() });

  async function run(action: Action, reason = "") {
    setBusy(action);
    try {
      const key = keys.current[action];
      const next = action === "verify" ? await verifyRep(rep.id, key) : action === "reject" ? await rejectRep(rep.id, reason, key) : await revokeRep(rep.id, reason, key);
      keys.current[action] = newIdempotencyKey();
      setAsking(null);
      onChanged(next);
      toast(`${rep.user.name} ${DONE[action]}`, "success");
    } catch (err) {
      if (!keepIdempotencyKey(err)) keys.current[action] = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(null);
    }
  }

  const institutionLive = rep.institution.status === "verified";
  return (
    <div className={styles.detail}>
      <dl className={styles.facts}>
        {showInstitution && (
          <Fact
            label="Institution"
            value={<Link href={`/admin/institutions/${rep.institution.id}`}>{`${rep.institution.name} ›`}</Link>}
            warn={!institutionLive}
          />
        )}
        {showInstitution && <Fact label="Institution status" value={STATUS_LABEL[rep.institution.status].label} warn={!institutionLive} />}
        <Fact label="Role" value={rep.designation} />
        <Fact label="Official email" value={rep.officialEmail ?? "Not given"} warn={!rep.officialEmail} />
        <Fact label="Asked" value={date(rep.createdAt)} />
        {rep.decidedAt && <Fact label="Decided" value={date(rep.decidedAt)} />}
        <Fact label="Account" value={<Link href={`/admin/users/${rep.user.id}`}>{`${rep.user.username ? `@${rep.user.username}` : rep.user.name} ›`}</Link>} />
      </dl>

      <section className={styles.group}>
        <h3 className={styles.subtitle}>Their proof</h3>
        <p className={styles.text}>{rep.proof}</p>
        {rep.proofPhotos.length > 0 ? (
          <div className={styles.thumbs}>
            {rep.proofPhotos.map((p) => (
              <a key={p.url} href={p.url} target="_blank" rel="noreferrer" aria-label="Open the proof photo">
                <img src={p.smaller[0]?.url ?? p.url} alt="" />
              </a>
            ))}
          </div>
        ) : (
          <p className={styles.muted}>No photos.</p>
        )}
      </section>

      {rep.reason && rep.status !== "verified" && <p className={styles.muted}>{`Reason they saw: ${rep.reason}`}</p>}

      {canManage &&
        (asking ? (
          <ReasonForm
            prompt={
              asking === "reject"
                ? "Why aren't they verified? They will see this and can send their proof again."
                : "Why are you taking their access away? They will see this. A verified representative can add them again, and Ruxstar checks them once more."
            }
            placeholder={asking === "reject" ? "For example: the ID card photo is unreadable." : "For example: they no longer work there."}
            confirm={asking === "reject" ? "Turn down" : "Take access away"}
            busy={busy === asking}
            onCancel={() => setAsking(null)}
            onSubmit={(reason) => run(asking, reason)}
          />
        ) : rep.status === "pending" ? (
          <div className={styles.actions}>
            {!institutionLive && <span className={styles.muted}>The institution isn&apos;t verified yet.</span>}
            <Button variant="secondary" disabled={!!busy} onClick={() => setAsking("reject")}>
              Turn down
            </Button>
            <Button loading={busy === "verify"} disabled={!!busy} icon={<Icon name="check" size={18} />} onClick={() => run("verify")}>
              Verify
            </Button>
          </div>
        ) : rep.status === "verified" ? (
          <div className={styles.actions}>
            <Button variant="danger" disabled={!!busy} onClick={() => setAsking("revoke")}>
              Take access away
            </Button>
          </div>
        ) : null)}
    </div>
  );
}
