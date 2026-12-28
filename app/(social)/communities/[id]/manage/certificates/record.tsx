"use client";

import Link from "next/link";
import { useState } from "react";
import { CertificateCard } from "@/components/certificates/CertificateCard";
import { PhotoPicks, type Picked } from "@/components/institutions/fields";
import { PrivateFile, RecordHistory, RecordPrivate, RecordQr } from "@/components/records/RecordDetails";
import { PdfPick, RecordFields, type PickedPdf } from "@/components/records/RecordFields";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Tag } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { correctRecord, recordPdf, REVOKE_REASON_MAX, REVOKE_REASON_MIN, revokeCertificate, type CorrectInput, type RepCertificate } from "@/lib/api/colleges";
import type { Institution } from "@/lib/api/institutions";
import { changesOf, kindLabel, recordDraft, recordProblems } from "@/lib/records";
import { exact, istDate } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import records from "@/components/records/records.module.css";

interface ActionProps {
  institution: Institution;
  record: RepCertificate;
  onChanged: (next: RepCertificate) => void;
  onCancel: () => void;
}

/** Runs one change to the record. Toasts sit under an open dialog, so problems show in the form. */
function useChange(onChanged: (next: RepCertificate) => void) {
  const onSignedOut = useOnSignedOut();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<RepCertificate>) => {
    setBusy(true);
    setError(null);
    try {
      onChanged(await action());
    } catch (err) {
      if (!onSignedOut(err)) setError(formError(err).message);
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

const shortReason = (reason: string) => reason.trim().length < REVOKE_REASON_MIN;

function Correct({ institution, record, onChanged, onCancel }: ActionProps) {
  const today = istDate();
  const [draft, setDraft] = useState(() => recordDraft(today, record));
  const [pdf, setPdf] = useState<PickedPdf | null>(record.pdf && { id: "kept", ...record.pdf });
  const [photo, setPhoto] = useState<Picked[]>(record.file ? [{ id: "kept", url: record.file.url }] : []);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const { busy, error, setError, run } = useChange(onChanged);
  const problems = recordProblems(draft, today);

  const save = () => {
    setTried(true);
    if (Object.keys(problems).length || shortReason(reason)) return;
    if (pdf && pdf.id === null) return setError("Wait for the PDF, or take it off.");
    const photoId = photo[0]?.id;
    const changes: Omit<CorrectInput, "reason"> = {
      ...changesOf(record, draft),
      ...(pdf?.id !== "kept" && (pdf || record.pdf) ? { pdfFileId: pdf?.id ?? null } : {}),
      ...(photoId !== "kept" && (photoId || record.file) ? { fileId: photoId ?? null } : {}),
    };
    if (Object.keys(changes).length === 0) return setError("Nothing has changed yet.");
    void run(() => correctRecord(institution.id, record.id, { ...changes, reason: reason.trim() }));
  };

  return (
    <div className={vendor.form}>
      <h3 className={records.heading}>Correct this record</h3>
      <RecordFields draft={draft} problems={tried ? problems : {}} today={today} onChange={setDraft} />
      <PdfPick institutionId={institution.id} value={pdf} onChange={setPdf} />
      <PhotoPicks label="Picture (optional)" photos={photo} max={1} side={2000} onChange={setPhoto} />
      <TextArea
        label="Why? (the student sees it)"
        value={reason}
        max={REVOKE_REASON_MAX}
        placeholder="For example: the total was typed wrong."
        error={tried && shortReason(reason) ? `At least ${REVOKE_REASON_MIN} characters.` : undefined}
        onChange={setReason}
      />
      <p className={vendor.faint}>It becomes a new version. The one before stays in the history with your name and the reason.</p>
      {error && (
        <p className={records.error} role="alert">
          {error}
        </p>
      )}
      <div className={vendor.actions}>
        <Button loading={busy} onClick={save}>
          Save the correction
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function Revoke({ institution, record, onChanged, onCancel }: ActionProps) {
  const [reason, setReason] = useState("");
  const { busy, error, run } = useChange(onChanged);
  const short = shortReason(reason);
  return (
    <div className={vendor.form}>
      <TextArea
        label="Why? (the student sees it)"
        value={reason}
        max={REVOKE_REASON_MAX}
        placeholder="For example: issued by mistake."
        error={reason.trim() && short ? `At least ${REVOKE_REASON_MIN} characters.` : undefined}
        onChange={setReason}
      />
      <p className={vendor.faint}>It leaves their profile, and checks of its credential ID say it was revoked. This can&apos;t be undone.</p>
      {error && (
        <p className={records.error} role="alert">
          {error}
        </p>
      )}
      <div className={vendor.actions}>
        <Button variant="danger" loading={busy} disabled={short} onClick={() => void run(() => revokeCertificate(institution.id, record.id, reason.trim()))}>
          Revoke
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** One issued record as its college sees it: delivery, notes, PDF and history, and correcting or revoking it. */
export function RepRecord({ institution, record: r, onChanged }: { institution: Institution; record: RepCertificate; onChanged: (next: RepCertificate) => void }) {
  const [doing, setDoing] = useState<"correct" | "revoke" | null>(null);
  const open = r.status === "valid" && institution.status === "verified";
  const act = {
    institution,
    record: r,
    onCancel: () => setDoing(null),
    onChanged: (next: RepCertificate) => {
      setDoing(null);
      onChanged(next);
    },
  };

  if (doing === "correct") return <Correct {...act} />;
  return (
    <div className={records.stack}>
      <div className={vendor.chips}>
        <Tag>{kindLabel(r.kind)}</Tag>
        {r.status === "revoked" ? <Tag tone="danger">Revoked</Tag> : <Tag tone="success">Delivered to their Passport</Tag>}
        {r.version > 1 && <Tag>{`Version ${r.version}`}</Tag>}
        {r.shown && <Tag>On their profile</Tag>}
      </div>
      <p>
        {"To "}
        <Link href={`/u/${r.student.username ?? r.student.id}`}>{r.student.name}</Link>
        <span className={vendor.muted}>{` · ${exact(r.createdAt)}`}</span>
      </p>
      {r.status === "revoked" && <p className={vendor.muted}>{`Revoked${r.revokedAt ? ` ${exact(r.revokedAt)}` : ""}${r.revokeReason ? `: ${r.revokeReason}` : ""}`}</p>}
      <CertificateCard c={r} />
      <RecordPrivate record={r} />
      {r.pdf && <PrivateFile key={r.version} file={r.pdf} note="Only the student and your representatives" load={() => recordPdf(institution.id, r.id)} save={() => recordPdf(institution.id, r.id)} />}
      {r.internalNotes && (
        <div className={records.internal}>
          <strong>Internal notes: the student never sees these</strong>
          <p>{r.internalNotes}</p>
        </div>
      )}
      <RecordQr credentialId={r.credentialId} />
      <RecordHistory versions={r.versions} />
      {doing === "revoke" ? (
        <Revoke {...act} />
      ) : (
        open && (
          <div className={vendor.actions}>
            <Button variant="secondary" onClick={() => setDoing("correct")}>
              Correct
            </Button>
            <Button variant="ghost" onClick={() => setDoing("revoke")}>
              Revoke
            </Button>
          </div>
        )
      )}
    </div>
  );
}
