"use client";

import { useRef, useState } from "react";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Icon, Input } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import {
  CERT_DESCRIPTION_MAX,
  CERT_TITLE_MAX,
  RECORD_COURSE_MAX,
  RECORD_NOTE_MAX,
  RECORD_PERIOD_MAX,
  RECORD_SUBJECTS_MAX,
  uploadRecordPdf,
} from "@/lib/api/colleges";
import { fileSize } from "@/lib/api/orders";
import { KIND, KINDS, NO_SUBJECT, pdfProblem, takesMarks, type RecordDraft, type RecordProblems, type SubjectDraft } from "@/lib/records";
import order from "@/components/shop/order.module.css";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./records.module.css";

/** What a record says, for issuing one and correcting it. */
export function RecordFields({
  draft: d,
  problems,
  today,
  onChange,
}: {
  draft: RecordDraft;
  problems: RecordProblems;
  today: string;
  onChange: (next: RecordDraft) => void;
}) {
  const set = (patch: Partial<RecordDraft>) => onChange({ ...d, ...patch });
  const setSubject = (at: number, patch: Partial<SubjectDraft>) => set({ subjects: d.subjects.map((s, i) => (i === at ? { ...s, ...patch } : s)) });
  const kind = KIND[d.kind];

  return (
    <>
      <div className={vendor.field}>
        <span className={vendor.label}>Type</span>
        <div className={vendor.chips}>
          {KINDS.map((k) => (
            <button key={k.value} type="button" className={vendor.chip} aria-pressed={d.kind === k.value} onClick={() => set({ kind: k.value })}>
              {k.label}
            </button>
          ))}
        </div>
      </div>
      <Input label="Title" value={d.title} maxLength={CERT_TITLE_MAX} placeholder={kind.title} error={problems.title} onChange={(e) => set({ title: e.target.value })} />
      <div className={styles.quad}>
        <Input
          label="Period (optional)"
          value={d.period}
          maxLength={RECORD_PERIOD_MAX}
          placeholder="Semester 4, 2025-26"
          onChange={(e) => set({ period: e.target.value })}
        />
        <Input
          label={`${kind.course} (optional)`}
          value={d.eventOrCourse}
          maxLength={RECORD_COURSE_MAX}
          onChange={(e) => set({ eventOrCourse: e.target.value })}
        />
        <Input label="Issue date" type="date" value={d.issuedOn} max={today} error={problems.issuedOn} onChange={(e) => set({ issuedOn: e.target.value })} />
      </div>

      {takesMarks(d) && (
        <>
          <div className={styles.quad}>
            <Input
              label={d.kind === "marksheet" ? "Total marks" : "Marks (optional)"}
              value={d.score}
              maxLength={40}
              placeholder="412"
              error={problems.score}
              onChange={(e) => set({ score: e.target.value })}
            />
            <Input label="Out of (optional)" value={d.maxScore} maxLength={40} placeholder="500" onChange={(e) => set({ maxScore: e.target.value })} />
            <Input label="Grade (optional)" value={d.grade} maxLength={20} placeholder="A" onChange={(e) => set({ grade: e.target.value })} />
            <Input
              label="Percentage (optional)"
              value={d.percentage}
              maxLength={7}
              inputMode="decimal"
              placeholder="82.4"
              error={problems.percentage}
              onChange={(e) => set({ percentage: e.target.value })}
            />
          </div>
          <div className={vendor.field} role="group" aria-label="Subjects">
            <span className={vendor.label}>Subjects (optional)</span>
            {d.subjects.map((s, i) => (
              <div key={i} className={styles.subject}>
                <Input label="Subject" value={s.name} maxLength={80} onChange={(e) => setSubject(i, { name: e.target.value })} />
                <Input label="Marks" value={s.score} maxLength={40} onChange={(e) => setSubject(i, { score: e.target.value })} />
                <Input label="Out of" value={s.maxScore} maxLength={40} onChange={(e) => setSubject(i, { maxScore: e.target.value })} />
                <Input label="Grade" value={s.grade} maxLength={20} onChange={(e) => setSubject(i, { grade: e.target.value })} />
                <button
                  type="button"
                  className={styles.remove}
                  aria-label={`Remove ${s.name || `subject ${i + 1}`}`}
                  onClick={() => set({ subjects: d.subjects.filter((_, x) => x !== i) })}
                >
                  <Icon name="close" size={18} />
                </button>
              </div>
            ))}
            {problems.subjects && (
              <p className={styles.error} role="alert">
                {problems.subjects}
              </p>
            )}
            {d.subjects.length < RECORD_SUBJECTS_MAX && (
              <div>
                <Button variant="ghost" icon={<Icon name="plus" size={18} />} onClick={() => set({ subjects: [...d.subjects, NO_SUBJECT] })}>
                  Add a subject
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      <TextArea
        label="Details (optional, on the public check)"
        value={d.description}
        max={CERT_DESCRIPTION_MAX}
        placeholder="What it was for, in a line or two. Leave out marks and anything private."
        onChange={(description) => set({ description })}
      />
      <TextArea
        label={d.kind === "academic_review" ? "Review for the student" : "Feedback for the student (optional)"}
        value={d.feedback}
        max={RECORD_NOTE_MAX}
        placeholder="The student reads this. It's never on the public check."
        error={problems.feedback}
        onChange={(feedback) => set({ feedback })}
      />
      <TextArea
        label="Internal notes (optional, never shown to the student)"
        value={d.internalNotes}
        max={RECORD_NOTE_MAX}
        placeholder="For the college's representatives only."
        onChange={(internalNotes) => set({ internalNotes })}
      />
    </>
  );
}

export interface PickedPdf {
  /** Null while it uploads or after it failed; "kept" for the one the record already has. */
  id: string | null;
  name: string;
  bytes: number;
  failed?: { file: File; key: string };
}

/** Uploads a private PDF as soon as it is picked. */
export function PdfPick({ institutionId, value, onChange }: { institutionId: string; value: PickedPdf | null; onChange: (next: PickedPdf | null) => void }) {
  const onSignedOut = useOnSignedOut();
  const [error, setError] = useState<string | null>(null);
  /** The pick on screen, so an upload that ends after it was removed is dropped. */
  const turn = useRef(0);

  const upload = async (file: File, key: string) => {
    const mine = ++turn.current;
    setError(null);
    onChange({ id: null, name: file.name, bytes: file.size });
    try {
      const saved = await uploadRecordPdf(institutionId, file, key);
      if (turn.current === mine) onChange({ id: saved.id, name: saved.name, bytes: saved.bytes });
    } catch (err) {
      if (turn.current !== mine || onSignedOut(err)) return;
      setError(formError(err).message);
      onChange({ id: null, name: file.name, bytes: file.size, failed: { file, key: keepIdempotencyKey(err) ? key : newIdempotencyKey() } });
    }
  };

  const pick = (file: File | undefined) => {
    if (!file) return;
    const problem = pdfProblem(file);
    if (problem) return setError(problem);
    void upload(file, newIdempotencyKey());
  };

  return (
    <div className={vendor.field}>
      <span className={vendor.label}>PDF (optional)</span>
      {value ? (
        <div className={order.file}>
          <Icon name={value.failed ? "alert" : "lock"} size={20} />
          <span className={order.fileText}>
            <span className={order.fileName}>{value.name}</span>
            <span className={styles.muted} role="status">
              {value.failed ? "Not uploaded" : value.id === null ? "Uploading…" : fileSize(value.bytes)}
            </span>
          </span>
          {value.failed && (
            <button type="button" className={order.fileDownload} onClick={() => void upload(value.failed!.file, value.failed!.key)}>
              Try again
            </button>
          )}
          <button
            type="button"
            className={styles.remove}
            aria-label={`Remove ${value.name}`}
            onClick={() => {
              turn.current++;
              setError(null);
              onChange(null);
            }}
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      ) : (
        <label className={order.drop}>
          <Icon name="plus" size={20} />
          <span className={order.fileText}>
            <span className={order.fileName}>Add a PDF</span>
            <span className={styles.muted}>Up to 15 MB. Only the student and your representatives can open it.</span>
          </span>
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
