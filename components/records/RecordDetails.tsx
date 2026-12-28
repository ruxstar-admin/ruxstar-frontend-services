"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { verifyHref } from "@/components/certificates/CertificateCard";
import { QrCode } from "@/components/kyc/QrCode";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Icon } from "@/components/ui";
import { formError } from "@/lib/api/account";
import type { RecordMarks, RecordPdf, RecordVersion } from "@/lib/api/colleges";
import { fileSize } from "@/lib/api/orders";
import { saveFile } from "@/lib/api/private-files";
import { marksText } from "@/lib/records";
import { exact } from "@/lib/time";
import { PdfPages } from "./PdfPages";
import styles from "./records.module.css";

interface Private {
  period: string | null;
  eventOrCourse: string | null;
  marks: RecordMarks | null;
  feedback: string | null;
}

/** The parts of a record that public checks never show: period, course, marks and shared feedback. */
export function RecordPrivate({ record: r }: { record: Private }) {
  if (!r.period && !r.eventOrCourse && !r.marks && !r.feedback) return null;
  return (
    <>
      <dl className={styles.facts}>
        {r.period && (
          <div>
            <dt>Period</dt>
            <dd>{r.period}</dd>
          </div>
        )}
        {r.eventOrCourse && (
          <div>
            <dt>Course or event</dt>
            <dd>{r.eventOrCourse}</dd>
          </div>
        )}
        {r.marks && (
          <div>
            <dt>Marks</dt>
            <dd>{marksText(r.marks)}</dd>
          </div>
        )}
        {r.feedback && (
          <div className={styles.wide}>
            <dt>Feedback</dt>
            <dd>{r.feedback}</dd>
          </div>
        )}
      </dl>
      {r.marks && r.marks.subjects.length > 0 && (
        <div className={styles.scroll} tabIndex={0} role="region" aria-label="Marks by subject">
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Subject</th>
                <th scope="col">Marks</th>
                <th scope="col">Grade</th>
              </tr>
            </thead>
            <tbody>
              {r.marks.subjects.map((s, i) => (
                <tr key={i}>
                  <td>{s.name}</td>
                  <td>{s.maxScore ? `${s.score} / ${s.maxScore}` : s.score}</td>
                  <td>{s.grade ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

const ACTION: Record<RecordVersion["action"], string> = { issued: "Issued", corrected: "Corrected", revoked: "Revoked" };

/** Every version with who, when and why. */
export function RecordHistory({ versions }: { versions: RecordVersion[] }) {
  return (
    <section className={styles.stack} aria-label="History">
      <h3 className={styles.heading}>History</h3>
      <ol className={styles.history}>
        {[...versions].reverse().map((v) => (
          <li key={v.version}>
            <p>{`${ACTION[v.action]} · version ${v.version}`}</p>
            <p className={styles.muted}>{`${exact(v.at)} by ${v.actor.name}`}</p>
            {v.reason && <p className={styles.muted}>{`Reason: ${v.reason}`}</p>}
            {v.action === "corrected" && <p className={styles.muted}>{`Then: ${[v.snapshot.title, v.snapshot.marks && marksText(v.snapshot.marks)].filter(Boolean).join(" · ")}`}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Anyone can scan it to see who issued the record and whether it still stands; never the marks, feedback or PDF. */
export function RecordQr({ credentialId }: { credentialId: string }) {
  return (
    <div className={styles.qr}>
      <QrCode value={`https://ruxstar.com${verifyHref(credentialId)}`} size={120} label={`QR code to check ${credentialId}`} />
      <div className={styles.qrText}>
        <p className={styles.muted}>Scan to check it&apos;s real. It shows the title, issuer, date and status, never marks, feedback or the PDF.</p>
        <Link href={verifyHref(credentialId)}>Open the check</Link>
      </div>
    </div>
  );
}

/** A private PDF: read it here, and save it unless `viewOnly`. `load` checks access on the server every time. */
export function PrivateFile({
  file,
  load,
  save,
  note,
  watermark,
}: {
  file: Pick<RecordPdf, "name" | "bytes">;
  load: () => Promise<Blob>;
  /** Left out when saving isn't allowed; `load` again when the same bytes do. */
  save?: () => Promise<Blob>;
  note: ReactNode;
  watermark?: string;
}) {
  const onSignedOut = useOnSignedOut();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState<"open" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (what: "open" | "save", action: () => Promise<void>) => {
    setBusy(what);
    setError(null);
    try {
      await action();
    } catch (err) {
      if (!onSignedOut(err)) setError(formError(err).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={styles.stack}>
      <div>
        <p>{file.name}</p>
        <p className={styles.muted}>
          {fileSize(file.bytes)} · {note}
        </p>
      </div>
      <div className={styles.actions}>
        <Button
          variant="secondary"
          loading={busy === "open"}
          disabled={busy !== null}
          aria-expanded={blob !== null}
          onClick={() => (blob ? setBlob(null) : void run("open", async () => setBlob(await load())))}
        >
          {blob ? "Hide the file" : "View the file"}
        </Button>
        {save && (
          <Button
            variant="ghost"
            icon={<Icon name="download" size={18} />}
            loading={busy === "save"}
            disabled={busy !== null}
            onClick={() => void run("save", async () => saveFile(await save(), file.name))}
          >
            Download
          </Button>
        )}
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {blob && <PdfPages blob={blob} name={file.name} watermark={watermark} />}
    </div>
  );
}
