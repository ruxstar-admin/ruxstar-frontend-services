"use client";

import { useState } from "react";
import { issuedDate } from "@/components/certificates/CertificateCard";
import { StudentPicker, type Picked as Person } from "@/components/communities/MemberPicker";
import { PhotoPicks, type Picked } from "@/components/institutions/fields";
import { PassportDialog } from "@/components/passport/views";
import { RecordPrivate } from "@/components/records/RecordDetails";
import { PdfPick, RecordFields, type PickedPdf } from "@/components/records/RecordFields";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Icon, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { newIdempotencyKey } from "@/lib/api/client";
import { issueCertificate, issuedCertificates, previewRecord, type CertificateIssuer, type IssueInput, type RecordPreview } from "@/lib/api/colleges";
import type { Institution } from "@/lib/api/institutions";
import { issueInput, kindLabel, recordDraft, recordProblems } from "@/lib/records";
import { istDate } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import records from "@/components/records/records.module.css";

export function IssuerChips({ issuers, value, onChange }: { issuers: CertificateIssuer[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className={vendor.field}>
      <span className={vendor.label}>From</span>
      <div className={vendor.chips}>
        {issuers.map((i) => (
          <button key={i.id} type="button" className={vendor.chip} aria-pressed={value === i.id} onClick={() => onChange(i.id)}>
            {i.name}
          </button>
        ))}
      </div>
    </div>
  );
}

interface Ready {
  body: IssueInput;
  preview: RecordPreview;
  /** The same record may already be in their Passport. */
  again: boolean;
}

/** Everything the student will see, and what they won't, before it goes to their Passport. */
function Preview({ institutionId, ready, onIssued, onClose }: { institutionId: string; ready: Ready; onIssued: (name: string) => void; onClose: () => void }) {
  const onSignedOut = useOnSignedOut();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { recipient, issuer, college, studentVisible: seen, internalNotes } = ready.preview;

  const issue = async () => {
    setBusy(true);
    setError(null);
    try {
      await issueCertificate(institutionId, ready.body);
      onIssued(recipient.name);
    } catch (err) {
      if (!onSignedOut(err)) setError(formError(err).message);
      setBusy(false);
    }
  };

  return (
    <PassportDialog title="Check before you issue" keepOpen onClose={onClose}>
      {ready.again && (
        <p className={vendor.note}>
          <Icon name="alert" size={18} />
          <span>{`${recipient.name} already has a record with this type, title and date. Issue again only if you mean a second one.`}</span>
        </p>
      )}
      <dl className={records.facts}>
        <div>
          <dt>To</dt>
          <dd>{recipient.username ? `${recipient.name} (@${recipient.username})` : recipient.name}</dd>
        </div>
        <div>
          <dt>From</dt>
          <dd>{`${issuer.name}, ${college.name}`}</dd>
        </div>
      </dl>
      <h3 className={records.heading}>What the student sees</h3>
      <dl className={records.facts}>
        <div>
          <dt>{kindLabel(seen.kind)}</dt>
          <dd>{seen.title}</dd>
        </div>
        <div>
          <dt>Issue date</dt>
          <dd>{issuedDate(seen.issuedOn)}</dd>
        </div>
        <div>
          <dt>PDF</dt>
          <dd>{seen.pdfName ?? "None"}</dd>
        </div>
        <div>
          <dt>Picture</dt>
          <dd>{seen.hasPhoto ? "Added" : "None"}</dd>
        </div>
        {seen.description && (
          <div className={records.wide}>
            <dt>Details</dt>
            <dd>{seen.description}</dd>
          </div>
        )}
      </dl>
      <RecordPrivate record={seen} />
      {internalNotes && (
        <div className={records.internal}>
          <strong>Internal notes: the student never sees these</strong>
          <p>{internalNotes}</p>
        </div>
      )}
      {error && (
        <p className={records.error} role="alert">
          {error}
        </p>
      )}
      <div className={vendor.actions}>
        <Button loading={busy} onClick={() => void issue()}>
          Issue to Passport
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Go back and change
        </Button>
      </div>
    </PassportDialog>
  );
}

/** One record for one student: fill in, check, then issue. */
export function IssueForm({ institution, issuers, onIssued }: { institution: Institution; issuers: CertificateIssuer[]; onIssued: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const today = istDate();
  const [issuerId, setIssuerId] = useState(issuers.length === 1 ? issuers[0]!.id : "");
  const [student, setStudent] = useState<Person[]>([]);
  const [draft, setDraft] = useState(() => recordDraft(today));
  const [photo, setPhoto] = useState<Picked[]>([]);
  const [pdf, setPdf] = useState<PickedPdf | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<Ready | null>(null);
  const chosen = student[0];
  const problems = recordProblems(draft, today);
  const waiting = pdf !== null && pdf.id === null;
  const missing = !issuerId ? "Choose who it's from." : !chosen ? "Choose the student." : waiting ? "Wait for the PDF, or take it off." : null;

  const preview = async () => {
    setTried(true);
    if (missing || !chosen || Object.keys(problems).length) return;
    setBusy(true);
    try {
      const body = issueInput(draft, {
        issuerId,
        userId: chosen.id,
        ...(photo[0] ? { fileId: photo[0].id } : {}),
        ...(pdf?.id ? { pdfFileId: pdf.id } : {}),
      });
      const [checked, before] = await Promise.all([previewRecord(institution.id, body), issuedCertificates(institution.id, { userId: chosen.id, kind: draft.kind, status: "valid" })]);
      const same = (title: string) => title.trim().toLowerCase() === draft.title.trim().toLowerCase();
      setReady({
        // One reference for this confirmation: a retry after a lost connection answers with the record already made.
        body: { ...body, clientRef: newIdempotencyKey() },
        preview: checked,
        again: checked.duplicate || before.items.some((c) => same(c.title) && c.issuedOn === draft.issuedOn),
      });
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${vendor.card} ${vendor.form}`}>
      <IssuerChips issuers={issuers} value={issuerId} onChange={setIssuerId} />
      <div className={vendor.field}>
        <span className={vendor.label}>To (a student, or a former one)</span>
        {chosen ? (
          <div className={vendor.row}>
            <span className={vendor.rowText}>
              <span className={vendor.rowTitle}>{chosen.name}</span>
              <span className={vendor.muted}>{[chosen.username && `@${chosen.username}`, chosen.detail].filter(Boolean).join(" · ")}</span>
            </span>
            <Button variant="ghost" onClick={() => setStudent([])}>
              Change
            </Button>
          </div>
        ) : (
          <StudentPicker institutionId={institution.id} status="all" picked={student} max={1} onChange={setStudent} />
        )}
      </div>
      <RecordFields draft={draft} problems={tried ? problems : {}} today={today} onChange={setDraft} />
      <PdfPick institutionId={institution.id} value={pdf} onChange={setPdf} />
      <PhotoPicks
        label="Picture (optional)"
        photos={photo}
        max={1}
        side={2000}
        hint="JPG or PNG. It shows wherever the student shows the record, so use the PDF for anything private."
        onChange={setPhoto}
      />
      {tried && missing && (
        <p className={records.error} role="alert">
          {missing}
        </p>
      )}
      <div className={vendor.actions}>
        <Button loading={busy} disabled={institution.status !== "verified"} onClick={() => void preview()}>
          Preview
        </Button>
      </div>
      <p className={vendor.faint}>Nothing is sent until you confirm. The student is told once, and it stays private in their Passport until they share it.</p>
      {ready && (
        <Preview
          institutionId={institution.id}
          ready={ready}
          onClose={() => setReady(null)}
          onIssued={(name) => {
            setReady(null);
            toast(`Delivered to ${name}'s Passport. They were told.`, "success");
            setStudent([]);
            setDraft({ ...recordDraft(today), kind: draft.kind });
            setPhoto([]);
            setPdf(null);
            setTried(false);
            onIssued();
          }}
        />
      )}
    </div>
  );
}
