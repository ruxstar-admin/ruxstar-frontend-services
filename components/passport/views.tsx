"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button, Icon, Segmented, Tag } from "@/components/ui";
import type { PassportSection, PublicPassportEntry } from "@/lib/api/passport";
import { byYear, dateText, rangeText, SECTION, SECTIONS, type PassportRow } from "@/lib/passport";
import { kindLabel } from "@/lib/records";
import styles from "./passport.module.css";

/** Who stands behind it: the student alone, or the institution that issued it. */
export function SourceTag({ verified }: { verified: boolean }) {
  return verified ? (
    <Tag tone="success">
      <Icon name="verified" size={14} />
      Institution verified
    </Tag>
  ) : (
    <Tag>
      <Icon name="user" size={14} />
      Self uploaded
    </Tag>
  );
}

function Row({ row, onOpen, inJourney }: { row: PassportRow; onOpen: (row: PassportRow) => void; inJourney?: boolean }) {
  const verified = row.itemType === "record";
  const dates = verified ? `Issued ${dateText(row.date!)}` : rangeText(row) || (row.date ? `Added ${dateText(row.date)}` : "");
  const from = [row.organization, row.subtitle].filter(Boolean).join(" · ");
  return (
    <button type="button" className={styles.row} data-verified={row.status === "valid" || undefined} onClick={() => onOpen(row)}>
      <span className={styles.rowText}>
        {inJourney && <span className={styles.overline}>{SECTION[row.section].label}</span>}
        <span className={styles.rowTitle}>{row.title}</span>
        {from && <span className={styles.meta}>{from}</span>}
        {dates && <span className={styles.meta}>{dates}</span>}
        <span className={styles.marks}>
          <SourceTag verified={verified} />
          {row.recordKind && <Tag>{kindLabel(row.recordKind)}</Tag>}
          {row.status === "revoked" && <Tag tone="danger">Revoked</Tag>}
          {row.hasAttachment && (
            <span className={styles.mark}>
              <Icon name="stack" size={14} />
              File
            </span>
          )}
          {row.onProfile !== null && (
            <span className={styles.mark}>
              <Icon name={row.onProfile ? "users" : "lock"} size={14} />
              {row.onProfile ? "On your profile" : "Only you"}
            </span>
          )}
        </span>
      </span>
      <Icon name="chevron-right" size={18} />
    </button>
  );
}

/** The six sections. With `onAdd`, empty ones show too, each with an Add button. */
function Sections({ rows, onOpen, onAdd }: { rows: PassportRow[]; onOpen: (row: PassportRow) => void; onAdd?: (section: PassportSection) => void }) {
  return (
    <div className={styles.sections}>
      {SECTIONS.map((s) => {
        const mine = rows.filter((r) => r.section === s.value);
        if (mine.length === 0 && !onAdd) return null;
        return (
          <section key={s.value} className={styles.section} aria-labelledby={`passport-${s.value}`}>
            <div className={styles.sectionHead}>
              <Icon name={s.icon} size={20} />
              <h2 id={`passport-${s.value}`} className={styles.sectionTitle}>
                {s.label}
              </h2>
              {mine.length > 0 && <span className={styles.count}>{mine.length}</span>}
              {onAdd && (
                <Button variant="ghost" className={styles.add} icon={<Icon name="plus" size={18} />} aria-label={`Add to ${s.label}`} onClick={() => onAdd(s.value)}>
                  Add
                </Button>
              )}
            </div>
            {mine.length === 0 ? (
              <p className={styles.muted}>{s.line}</p>
            ) : (
              <ul className={styles.list}>
                {mine.map((row) => (
                  <li key={row.id}>
                    <Row row={row} onOpen={onOpen} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Journey({ rows, onOpen }: { rows: PassportRow[]; onOpen: (row: PassportRow) => void }) {
  return (
    <div className={styles.journey}>
      {byYear(rows).map(({ year, rows: inYear }) => (
        <section key={year} aria-label={year}>
          <h2 className={styles.year}>{year}</h2>
          <ol className={styles.timeline}>
            {inYear.map((row) => (
              <li key={row.id} className={styles.stop} data-verified={row.status === "valid" || undefined}>
                <Row row={row} onOpen={onOpen} inJourney />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

type View = "sections" | "journey";
const VIEWS = [
  { value: "sections", label: "Passport" },
  { value: "journey", label: "My Journey" },
] as const satisfies readonly { value: View; label: string }[];

/** The Passport by section, or the same entries as a timeline. */
export function PassportViews({
  rows,
  onOpen,
  onAdd,
  emptyJourney,
  start = "sections",
}: {
  rows: PassportRow[];
  onOpen: (row: PassportRow) => void;
  onAdd?: (section: PassportSection) => void;
  emptyJourney?: ReactNode;
  start?: View;
}) {
  const [view, setView] = useState<View>(start);
  return (
    <>
      <Segmented label="Passport view" options={VIEWS} value={view} onChange={setView} />
      {view === "sections" ? <Sections rows={rows} onOpen={onOpen} onAdd={onAdd} /> : rows.length === 0 ? emptyJourney : <Journey rows={rows} onOpen={onOpen} />}
    </>
  );
}

/** Open for as long as it is rendered. `keepOpen` stops a stray click outside from losing what was typed. */
export function PassportDialog({ title, onClose, keepOpen, children }: { title: string; onClose: () => void; keepOpen?: boolean; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (!el.open) el.showModal();
    // Closing it, rather than only removing it, gives focus back to the row or button that opened it.
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="passport-dialog"
      onClose={(e) => !e.currentTarget.open && onClose()}
      onClick={(e) => !keepOpen && e.target === e.currentTarget && onClose()}
    >
      <div className={styles.dialogBody}>
        <div className={styles.dialogHead}>
          <h2 id="passport-dialog" className={styles.sectionTitle}>
            {title}
          </h2>
          <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Everything about one self-added entry; `children` are the owner's file, privacy and actions. */
export function EntryDetails({ entry, children }: { entry: PublicPassportEntry; children?: ReactNode }) {
  const labels = SECTION[entry.section];
  const facts = [
    { label: labels.organization, value: entry.organization },
    { label: labels.subtitle, value: entry.subtitle },
    { label: "When", value: rangeText(entry) },
  ].filter((f) => f.value);
  return (
    <div className={styles.details}>
      <div className={styles.detailsHead}>
        <h3 className={styles.detailsTitle}>{entry.title}</h3>
        <SourceTag verified={false} />
      </div>
      {facts.length > 0 && (
        <dl className={styles.facts}>
          {facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {entry.description && <p className={styles.description}>{entry.description}</p>}
      {entry.tags.length > 0 && (
        <ul className={styles.tags} aria-label="Tags">
          {entry.tags.map((t) => (
            <li key={t}>
              <Tag>{t}</Tag>
            </li>
          ))}
        </ul>
      )}
      {entry.url && /^https?:\/\//.test(entry.url) && (
        <a className={styles.link} href={entry.url} target="_blank" rel="noreferrer noopener nofollow">
          {entry.url.replace(/^https?:\/\//, "")}
        </a>
      )}
      {children}
    </div>
  );
}
