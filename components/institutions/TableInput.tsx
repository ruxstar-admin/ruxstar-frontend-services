"use client";

import { useId, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { saveFile } from "@/lib/api/private-files";
import { readTable, templateOf, type Column } from "@/lib/csv";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/records/records.module.css";

const TEXT_MAX_BYTES = 900_000;

/** A list from a spreadsheet: a CSV file, or rows pasted with their headings. `onRows` gets them once they can be read. */
export function TableInput<K extends string>({
  columns,
  maxRows,
  templateName,
  busy,
  action,
  onRows,
}: {
  columns: readonly Column<K>[];
  maxRows: number;
  templateName: string;
  busy: boolean;
  action: string;
  /** Answers with what's wrong with them, if anything. */
  onRows: (rows: Partial<Record<K, string>>[]) => string | null;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const read = async (file: File | undefined) => {
    if (!file) return;
    if (/\.xlsx?$/i.test(file.name)) return setProblem("Save the sheet as CSV first, or copy its cells and paste them here.");
    if (file.size > TEXT_MAX_BYTES) return setProblem("That file is too big. Split it into smaller lists.");
    setProblem(null);
    setText(await file.text());
  };

  const go = () => {
    const table = readTable(text, columns, maxRows);
    setProblem(table.problem ?? onRows(table.rows));
  };

  return (
    <div className={vendor.form}>
      <div className={vendor.actions}>
        <label className={vendor.chip}>
          <Icon name="plus" size={16} />
          Choose a CSV file
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            hidden
            onChange={(e) => {
              void read(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <button type="button" className={vendor.chip} onClick={() => saveFile(new Blob(["\uFEFF", templateOf(columns)], { type: "text/csv" }), templateName)}>
          <Icon name="download" size={16} />
          Get the template
        </button>
      </div>
      <div className={vendor.field}>
        <label htmlFor={id} className={vendor.label}>
          Or paste rows from a spreadsheet, with the headings
        </label>
        <textarea
          id={id}
          className={styles.paste}
          value={text}
          spellCheck={false}
          placeholder={templateOf(columns.filter((c) => c.example)).trim()}
          onChange={(e) => {
            setText(e.target.value);
            setProblem(null);
          }}
        />
        <p className={vendor.faint}>{`Columns: ${columns.map((c) => `${c.label}${c.required ? " (needed)" : ""}`).join(", ")}. Up to ${maxRows} rows.`}</p>
        {problem && (
          <p className={styles.error} role="alert">
            {problem}
          </p>
        )}
      </div>
      <div className={vendor.actions}>
        <Button loading={busy} disabled={!text.trim()} onClick={go}>
          {action}
        </Button>
      </div>
    </div>
  );
}
