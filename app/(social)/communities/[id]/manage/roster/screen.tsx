"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Managed, NotVerifiedNote } from "@/components/institutions/manage";
import { TableInput } from "@/components/institutions/TableInput";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Icon, Input, Tag, useToast, type TagTone } from "@/components/ui";
import { Failed, Loading } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import {
  deleteRosterEntry,
  editRosterEntry,
  roster,
  ROSTER_ROWS_MAX,
  STUDENT_QUERY_MAX,
  uploadRoster,
  type Institution,
  type RosterEntry,
  type RosterStatus,
  type RosterUpload,
} from "@/lib/api/institutions";
import { isoDate, type Column } from "@/lib/csv";
import { BATCH_MAX, COURSE_MAX, plural, ROLL_MAX } from "@/lib/institutions";
import { dateText } from "@/lib/passport";
import vendor from "@/components/vendor/vendor.module.css";
import certificates from "@/components/certificates/certificates.module.css";
import styles from "@/components/institutions/institutions.module.css";
import records from "@/components/records/records.module.css";

const NAME_MAX = 120;
const STATUS: Record<RosterStatus, { label: string; tone: TagTone }> = {
  active: { label: "Studying", tone: "success" },
  graduated: { label: "Graduated", tone: "neutral" },
  inactive: { label: "Not active", tone: "neutral" },
};
const STATUSES = Object.keys(STATUS) as RosterStatus[];

type Key = "rollNo" | "course" | "batch" | "studentName" | "courseEndDate" | "status";
const COLUMNS: Column<Key>[] = [
  { key: "rollNo", label: "Roll number", also: ["roll", "roll no"], required: true, max: 60, example: "23CS001" },
  { key: "course", label: "Course", required: true, max: 100, example: "B.Tech CSE" },
  { key: "batch", label: "Batch", required: true, max: 60, example: "2023-27" },
  { key: "studentName", label: "Name", also: ["student", "student name"], max: NAME_MAX, example: "Asha Rao" },
  { key: "courseEndDate", label: "Course ends", also: ["end date", "course end date"], max: 20, example: "2027-05-31" },
  { key: "status", label: "Status", max: 20, example: "active" },
];

/** The API's row errors name its own fields; say them the way the template does. */
const rowError = (error: string) => COLUMNS.reduce((text, c) => text.replace(new RegExp(`\\b${c.key}\\b`, "g"), c.label), error);

/** Keeps one key through a lost connection, and a fresh one for the next change. */
function useKeyed() {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const key = useRef(newIdempotencyKey());
  const [busy, setBusy] = useState(false);
  const run = async (action: (key: string) => Promise<void>) => {
    setBusy(true);
    try {
      await action(key.current);
      key.current = newIdempotencyKey();
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/** One row, to add or change. */
function EntryForm({ institution, entry, onSaved, onCancel }: { institution: Institution; entry?: RosterEntry; onSaved: (entry?: RosterEntry) => void; onCancel: () => void }) {
  const toast = useToast();
  const { busy, run } = useKeyed();
  const [d, setD] = useState({
    rollNo: entry?.rollNo ?? "",
    course: entry?.course ?? "",
    batch: entry?.batch ?? "",
    studentName: entry?.studentName ?? "",
    courseEndDate: entry?.courseEndDate ?? "",
    status: entry?.status ?? ("active" as RosterStatus),
  });
  const ready = d.rollNo.trim() && d.course.trim() && d.batch.trim();
  const set = (patch: Partial<typeof d>) => setD({ ...d, ...patch });

  const save = () =>
    run(async (key) => {
      const row = {
        rollNo: d.rollNo.trim(),
        course: d.course.trim(),
        batch: d.batch.trim(),
        studentName: d.studentName.trim() || null,
        courseEndDate: d.courseEndDate || null,
        status: d.status,
      };
      if (entry) return onSaved(await editRosterEntry(institution.id, entry.id, row, key));
      const { rows } = await uploadRoster(institution.id, [row], key);
      const problem = rows[0]?.errors[0];
      if (problem) return toast(rowError(problem), "danger");
      onSaved();
    });

  return (
    <form
      className={`${vendor.card} ${vendor.form}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) void save();
      }}
    >
      <div className={styles.split}>
        <Input label="Roll number" value={d.rollNo} maxLength={ROLL_MAX} autoComplete="off" onChange={(e) => set({ rollNo: e.target.value })} />
        <Input label="Course" value={d.course} maxLength={COURSE_MAX} onChange={(e) => set({ course: e.target.value })} />
        <Input label="Batch" value={d.batch} maxLength={BATCH_MAX} placeholder="2023-27" onChange={(e) => set({ batch: e.target.value })} />
        <Input label="Name (optional)" value={d.studentName} maxLength={NAME_MAX} autoComplete="off" onChange={(e) => set({ studentName: e.target.value })} />
        <Input label="Course ends on (optional)" type="date" value={d.courseEndDate} onChange={(e) => set({ courseEndDate: e.target.value })} />
      </div>
      <div className={vendor.chips} role="group" aria-label="Status">
        {STATUSES.map((s) => (
          <button key={s} type="button" className={vendor.chip} aria-pressed={d.status === s} onClick={() => set({ status: s })}>
            {STATUS[s].label}
          </button>
        ))}
      </div>
      <div className={vendor.actions}>
        <Button type="submit" loading={busy} disabled={!ready}>
          {entry ? "Save" : "Add to the roster"}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Upload({ institution, onUploaded, onCancel }: { institution: Institution; onUploaded: () => void; onCancel: () => void }) {
  const { busy, run } = useKeyed();
  const [result, setResult] = useState<RosterUpload | null>(null);

  if (result) {
    const { summary, rows } = result;
    const wrong = rows.filter((r) => r.status === "error");
    return (
      <div className={`${vendor.card} ${vendor.form}`}>
        <h3 className={records.heading}>{`${plural(summary.added, "row")} added, ${summary.updated} updated`}</h3>
        {wrong.length > 0 && (
          <>
            <p className={vendor.muted}>{`${plural(wrong.length, "row")} left out. Fix and send them again.`}</p>
            <ul className={styles.list}>
              {wrong.map((r) => (
                <li key={r.rowIndex} className={vendor.muted}>
                  {`Row ${r.rowIndex + 1}${r.rollNo ? ` (${r.rollNo})` : ""}: ${r.errors.map(rowError).join(" ")}`}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className={vendor.actions}>
          <Button onClick={onCancel}>Done</Button>
          <Button variant="ghost" onClick={() => setResult(null)}>
            Upload another list
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className={`${vendor.card} ${vendor.form}`}>
      <TableInput
        columns={COLUMNS}
        maxRows={ROSTER_ROWS_MAX}
        templateName="ruxstar-roster.csv"
        busy={busy}
        action="Upload the list"
        onRows={(rows) => {
          void run(async (key) => {
            setResult(
              await uploadRoster(
                institution.id,
                rows.map((r) => ({
                  ...r,
                  ...(r.courseEndDate ? { courseEndDate: isoDate(r.courseEndDate) } : {}),
                  ...(r.status ? { status: r.status.toLowerCase() } : {}),
                })),
                key,
              ),
            );
            onUploaded();
          });
          return null;
        }}
      />
      <p className={vendor.faint}>A row with the same roll number, course and batch is updated, not added twice. Status is active, graduated or inactive.</p>
      <div>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function Entry({ institution, entry, onChanged, onDeleted }: { institution: Institution; entry: RosterEntry; onChanged: (entry: RosterEntry) => void; onDeleted: () => void }) {
  const { busy, run } = useKeyed();
  const [doing, setDoing] = useState<"edit" | "delete" | null>(null);

  if (doing === "edit") {
    return (
      <li>
        <EntryForm
          institution={institution}
          entry={entry}
          onCancel={() => setDoing(null)}
          onSaved={(next) => {
            setDoing(null);
            if (next) onChanged(next);
          }}
        />
      </li>
    );
  }
  return (
    <li className={vendor.card}>
      <div className={vendor.spread}>
        <span className={vendor.rowText}>
          <span className={vendor.rowTitle}>{[entry.rollNo, entry.studentName].filter(Boolean).join(" · ")}</span>
          <span className={vendor.muted}>{[entry.course, entry.batch, entry.courseEndDate && `ends ${dateText(entry.courseEndDate)}`].filter(Boolean).join(" · ")}</span>
        </span>
        <Tag tone={STATUS[entry.status].tone}>{STATUS[entry.status].label}</Tag>
      </div>
      {doing === "delete" ? (
        <>
          <p className={vendor.muted}>Take this row off the roster? A student already linked stays linked.</p>
          <div className={vendor.actions}>
            <Button
              variant="danger"
              loading={busy}
              onClick={() =>
                void run(async (key) => {
                  await deleteRosterEntry(institution.id, entry.id, key);
                  onDeleted();
                })
              }
            >
              Take it off
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setDoing(null)}>
              Keep it
            </Button>
          </div>
        </>
      ) : (
        <div className={vendor.actions}>
          <Button variant="secondary" onClick={() => setDoing("edit")}>
            Edit
          </Button>
          <Button variant="ghost" onClick={() => setDoing("delete")}>
            Take off
          </Button>
        </div>
      )}
    </li>
  );
}

function Entries({ institution, q, status }: { institution: Institution; q: string; status: RosterStatus | "all" }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const load = useCallback(
    (cursor?: string) => roster(institution.id, { ...(q ? { q } : {}), ...(status === "all" ? {} : { status }) }, cursor),
    [institution.id, q, status],
  );
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(load);
  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={3} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={vendor.muted}>{q || status !== "all" ? "No one on the roster matches." : "Your roster is empty. Add students one at a time, or upload a list."}</p>;
  return (
    <>
      <ul className={styles.list}>
        {items.map((entry) => (
          <Entry
            key={entry.id}
            institution={institution}
            entry={entry}
            onChanged={(next) => {
              setItems((all) => all.map((x) => (x.id === next.id ? next : x)));
              toast("Saved.", "success");
            }}
            onDeleted={() => {
              setItems((all) => all.filter((x) => x.id !== entry.id));
              toast("Taken off the roster.", "success");
            }}
          />
        ))}
      </ul>
      {hasMore && (
        <div>
          <Button variant="secondary" loading={loadingMore} onClick={more}>
            Show more
          </Button>
        </div>
      )}
    </>
  );
}

function Roster({ institution }: { institution: Institution }) {
  const toast = useToast();
  const [adding, setAdding] = useState<"one" | "list" | null>(null);
  const [version, setVersion] = useState(0);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<RosterStatus | "all">("all");
  const open = institution.status === "verified";

  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <>
      {adding === "one" ? (
        <EntryForm
          institution={institution}
          onCancel={() => setAdding(null)}
          onSaved={() => {
            setAdding(null);
            setVersion((v) => v + 1);
            toast("On the roster.", "success");
          }}
        />
      ) : adding === "list" ? (
        <Upload institution={institution} onCancel={() => setAdding(null)} onUploaded={() => setVersion((v) => v + 1)} />
      ) : (
        <div className={vendor.actions}>
          <Button disabled={!open} onClick={() => setAdding("list")}>
            Upload a list
          </Button>
          <Button variant="secondary" icon={<Icon name="plus" size={18} />} disabled={!open} onClick={() => setAdding("one")}>
            Add one student
          </Button>
        </div>
      )}
      <section className={vendor.form} aria-labelledby="on-roster">
        <h2 id="on-roster" className={certificates.sectionTitle}>
          On the roster
        </h2>
        <Input label="Find a student" type="search" value={text} maxLength={STUDENT_QUERY_MAX} placeholder="Name or roll number" onChange={(e) => setText(e.target.value)} />
        <div className={vendor.chips} role="group" aria-label="Status">
          <button type="button" className={vendor.chip} aria-pressed={status === "all"} onClick={() => setStatus("all")}>
            Everyone
          </button>
          {STATUSES.map((s) => (
            <button key={s} type="button" className={vendor.chip} aria-pressed={status === s} onClick={() => setStatus(s)}>
              {STATUS[s].label}
            </button>
          ))}
        </div>
        <Entries key={`${q}:${status}:${version}`} institution={institution} q={q} status={status} />
      </section>
    </>
  );
}

/** The college's private list of its students, which join requests are checked against. */
export function RosterScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <h1 className={vendor.title}>Student roster</h1>
          <NotVerifiedNote institution={i} />
          <p className={vendor.muted}>Only your verified representatives see it. It&apos;s used to check join requests; being on it doesn&apos;t link anyone or give access to their Passport.</p>
          <Roster institution={i} />
        </>
      )}
    </Managed>
  );
}
