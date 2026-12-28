"use client";

import { useState } from "react";
import { TableInput } from "@/components/institutions/TableInput";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Tag, useToast, type TagTone } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { BULK_ROWS_MAX, issueBulk, previewBulk, type BulkPreview, type BulkResult, type BulkRow, type CertificateIssuer } from "@/lib/api/colleges";
import type { Institution } from "@/lib/api/institutions";
import { plural } from "@/lib/institutions";
import { BULK_COLUMNS, bulkRows, rowError } from "@/lib/records";
import { IssuerChips } from "./issue";
import vendor from "@/components/vendor/vendor.module.css";
import records from "@/components/records/records.module.css";

type RowStatus = BulkPreview["rows"][number]["status"] | BulkResult["rows"][number]["status"];
const ROW: Record<RowStatus, { label: string; tone: TagTone }> = {
  ready: { label: "Ready", tone: "success" },
  issued: { label: "Delivered", tone: "success" },
  duplicate: { label: "Already issued", tone: "neutral" },
  unmatched: { label: "No such student", tone: "warning" },
  ambiguous: { label: "More than one match", tone: "warning" },
  error: { label: "Problem", tone: "danger" },
};

function Rows({ rows, titles }: { rows: (BulkPreview["rows"][number] | BulkResult["rows"][number])[]; titles: BulkRow[] }) {
  return (
    <div className={records.scroll} tabIndex={0} role="region" aria-label="Rows">
      <table className={records.table}>
        <thead>
          <tr>
            <th scope="col">Row</th>
            <th scope="col">Student</th>
            <th scope="col">Title</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.rowIndex}>
              <td>{r.rowIndex + 1}</td>
              <td>{[r.rollNo, r.student?.name].filter(Boolean).join(" · ") || "–"}</td>
              <td>{titles[r.rowIndex]?.title ?? "–"}</td>
              <td>
                <Tag tone={ROW[r.status].tone}>{ROW[r.status].label}</Tag>
                {r.errors.map((e) => (
                  <p key={e} className={records.muted}>
                    {rowError(e)}
                  </p>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Many records from a spreadsheet: read, check every row, then issue the ones that are ready. */
export function BulkForm({ institution, issuers, onIssued }: { institution: Institution; issuers: CertificateIssuer[]; onIssued: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [issuerId, setIssuerId] = useState(issuers.length === 1 ? issuers[0]!.id : "");
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [preview, setPreview] = useState<BulkPreview | null>(null);
  const [result, setResult] = useState<BulkResult | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const check = (table: Parameters<typeof bulkRows>[0]) => {
    if (!issuerId) return "Choose who they're from first.";
    const read = bulkRows(table);
    if (read.problem) return read.problem;
    setRows(read.rows);
    void run(async () => setPreview(await previewBulk(institution.id, { issuerId, rows: read.rows })));
    return null;
  };

  const skipped = (s: { duplicates: number; unmatched: number; ambiguous: number; errors: number }) =>
    [
      s.duplicates && `${s.duplicates} already issued`,
      s.unmatched && `${s.unmatched} without a matching student`,
      s.ambiguous && `${s.ambiguous} matching more than one`,
      s.errors && `${s.errors} with problems`,
    ]
      .filter(Boolean)
      .join(", ");

  if (result) {
    const left = skipped(result.summary);
    return (
      <div className={`${vendor.card} ${vendor.form}`}>
        <h3 className={records.heading}>{`${plural(result.summary.issued, "record")} delivered`}</h3>
        <p className={vendor.muted}>{left ? `Not issued: ${left}.` : "Every row was issued, and each student was told."}</p>
        <Rows rows={result.rows} titles={rows} />
        <div className={vendor.actions}>
          <Button
            variant="secondary"
            onClick={() => {
              setResult(null);
              setPreview(null);
            }}
          >
            Issue another list
          </Button>
        </div>
      </div>
    );
  }

  if (preview) {
    const left = skipped(preview.summary);
    return (
      <div className={`${vendor.card} ${vendor.form}`}>
        <h3 className={records.heading}>{`${preview.summary.ready} of ${plural(preview.summary.total, "row")} ready, from ${preview.issuer.name}`}</h3>
        {left && <p className={vendor.muted}>{`These are skipped: ${left}.`}</p>}
        <Rows rows={preview.rows} titles={rows} />
        <div className={vendor.actions}>
          <Button
            loading={busy}
            disabled={preview.summary.ready === 0}
            onClick={() =>
              void run(async () => {
                setResult(await issueBulk(institution.id, { issuerId, rows }));
                onIssued();
              })
            }
          >
            {`Issue ${preview.summary.ready} to Passport`}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => setPreview(null)}>
            Change the list
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${vendor.card} ${vendor.form}`}>
      <IssuerChips issuers={issuers} value={issuerId} onChange={setIssuerId} />
      <TableInput columns={BULK_COLUMNS} maxRows={BULK_ROWS_MAX} templateName="ruxstar-records.csv" busy={busy} action="Check the list" onRows={check} />
      <p className={vendor.faint}>Students are matched by roll number. PDFs and pictures are added one record at a time, with Correct after issuing.</p>
    </div>
  );
}
