"use client";

import { useState } from "react";
import { CertificateCard } from "@/components/certificates/CertificateCard";
import { PrivateFile, RecordHistory, RecordPrivate, RecordQr } from "@/components/records/RecordDetails";
import { useOnSignedOut } from "@/components/social/session";
import { ButtonLink, Icon, Switch, Tag } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { showCertificate } from "@/lib/api/colleges";
import { passportRecordFile, type PassportRecord } from "@/lib/api/passport";
import { kindLabel } from "@/lib/records";
import { exact } from "@/lib/time";
import { SourceTag } from "./views";
import styles from "./passport.module.css";

/** A record an institution issued you, with its marks, PDF and history: read-only, apart from whether it shows. */
export function RecordView({ record: r, onChanged }: { record: PassportRecord; onChanged: (shown: boolean) => void }) {
  const onSignedOut = useOnSignedOut();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const revoked = r.status === "revoked";

  const toggle = async (shown: boolean) => {
    setSaving(true);
    setError(null);
    try {
      onChanged((await showCertificate(r.id, shown)).shown);
    } catch (err) {
      if (!onSignedOut(err)) setError(formError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.details}>
      <div className={styles.marks}>
        <SourceTag verified />
        <Tag>{kindLabel(r.kind)}</Tag>
        {revoked && <Tag tone="danger">Revoked</Tag>}
        {r.version > 1 && <Tag>{`Version ${r.version}`}</Tag>}
      </div>
      <CertificateCard c={r} />
      <RecordPrivate record={r} />
      {r.pdf && <PrivateFile key={r.version} file={r.pdf} note="Only you and your institution can open it" load={() => passportRecordFile(r.id)} save={() => passportRecordFile(r.id)} />}
      {revoked ? (
        <p className={styles.muted}>
          {`The institution took this back${r.revokedAt ? ` on ${exact(r.revokedAt)}` : ""}, so it isn't on your profile.${r.revokeReason ? ` Reason: ${r.revokeReason}` : ""}`}
        </p>
      ) : (
        <>
          <Switch
            checked={r.shown}
            disabled={saving}
            onChange={(shown) => void toggle(shown)}
            description="People see the title, details, issuer and date, even while your Passport is private. Never marks, feedback or the PDF."
          >
            Show on my profile
          </Switch>
          <div>
            <ButtonLink href={`/passport/shares/new?record=${r.id}`} variant="secondary" icon={<Icon name="share" size={18} />}>
              Share this for a while
            </ButtonLink>
          </div>
        </>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <RecordQr credentialId={r.credentialId} />
      <RecordHistory versions={r.versions} />
      <p className={styles.muted}>Issued by your institution, so it can&apos;t be edited or deleted here.</p>
    </div>
  );
}
