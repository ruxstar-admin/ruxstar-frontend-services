"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Icon, Input, Switch } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { fileSize } from "@/lib/api/orders";
import { addPassportEntry, editPassportEntry, uploadPassportFile, type PassportEntry, type PassportSection } from "@/lib/api/passport";
import {
  DESCRIPTION_MAX,
  draftOf,
  draftProblems,
  FILE_TYPES,
  fileProblem,
  inputOf,
  LINE_MAX,
  SECTION,
  SECTIONS,
  type DraftProblems,
  type EntryDraft,
} from "@/lib/passport";
import order from "@/components/shop/order.module.css";
import styles from "./passport.module.css";

/** A file picked here: uploading while `id` is null, until it arrives or fails. The key is kept after a lost connection. */
interface Picked {
  file: File;
  key: string;
  id: string | null;
  failed: boolean;
}

/** Adds an entry to `section`, or edits `entry`. */
export function EntryForm({
  section,
  entry,
  sharing,
  onSaved,
  onCancel,
}: {
  section: PassportSection;
  entry?: PassportEntry;
  /** The Passport shares the entries marked to show. */
  sharing: boolean;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const onSignedOut = useOnSignedOut();
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const current = useRef<Picked | null>(null);
  const [draft, setDraft] = useState(() => draftOf(section, entry));
  const [kept, setKept] = useState(entry?.attachment ?? null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [problems, setProblems] = useState<DraftProblems>({});
  const [fileError, setFileError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const labels = SECTION[draft.section];

  const set = <K extends keyof EntryDraft>(field: K, value: EntryDraft[K]) => {
    setDraft((d) => ({ ...d, [field]: value }));
    setProblems((p) => ({ ...p, [field]: undefined }));
  };

  const hold = (next: Picked | null) => {
    current.current = next;
    setPicked(next);
  };

  const upload = async (file: File, key: string) => {
    const mine: Picked = { file, key, id: null, failed: false };
    hold(mine);
    setFileError(null);
    try {
      const saved = await uploadPassportFile(file, key);
      // Removed or replaced while it was uploading.
      if (current.current === mine) hold({ ...mine, id: saved.id });
    } catch (err) {
      if (current.current !== mine || onSignedOut(err)) return;
      setFileError(formError(err).message);
      hold({ ...mine, failed: true, key: keepIdempotencyKey(err) ? key : newIdempotencyKey() });
    }
  };

  const pick = (file: File | undefined) => {
    if (!file) return;
    const problem = fileProblem(file);
    if (problem) return setFileError(problem);
    void upload(file, newIdempotencyKey());
  };

  const show = (found: DraftProblems) => {
    setProblems(found);
    const first = Object.keys(found)[0];
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    const found = draftProblems(draft);
    // A half-typed date reads as empty, so ask the field itself.
    for (const field of ["startDate", "endDate"] as const) {
      const input = form.current?.elements.namedItem(field);
      if (input instanceof HTMLInputElement && input.validity.badInput) found[field] = "Enter a full date.";
    }
    if (Object.values(found).some(Boolean)) return show(found);
    if (picked && !picked.id) return setFileError(picked.failed ? "The file wasn't uploaded. Try again or remove it." : "Wait for the file to finish uploading.");
    setSaving(true);
    setError(null);
    const body = inputOf(draft);
    // Left out when the file stays as it was.
    const file = picked?.id ? { attachmentId: picked.id } : entry?.attachment && !kept ? { attachmentId: null } : {};
    try {
      await (entry ? editPassportEntry(entry.id, { ...body, ...file }) : addPassportEntry({ ...body, ...file }));
      onSaved();
    } catch (err) {
      setSaving(false);
      if (onSignedOut(err)) return;
      const problem = formError(err);
      if (problem.field === "attachmentId") setFileError(problem.message);
      else if (problem.field && problem.field in draft) show({ [problem.field]: problem.message });
      else setError(problem.message);
    }
  }

  const file = picked ? { name: picked.file.name, bytes: picked.file.size } : kept;

  return (
    <form ref={form} className={styles.form} onSubmit={save} noValidate>
      <div className={styles.field}>
        <label htmlFor={`${id}-section`} className={styles.label}>
          Section
        </label>
        <select id={`${id}-section`} name="section" className={styles.select} value={draft.section} onChange={(e) => set("section", e.target.value as PassportSection)}>
          {SECTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      <Input label={labels.title} name="title" required maxLength={LINE_MAX} value={draft.title} onChange={(e) => set("title", e.target.value)} error={problems.title} />
      <Input
        label={`${labels.organization} (optional)`}
        name="organization"
        maxLength={LINE_MAX}
        value={draft.organization}
        onChange={(e) => set("organization", e.target.value)}
        error={problems.organization}
      />
      <Input
        label={`${labels.subtitle} (optional)`}
        name="subtitle"
        maxLength={LINE_MAX}
        value={draft.subtitle}
        onChange={(e) => set("subtitle", e.target.value)}
        error={problems.subtitle}
      />
      <div className={styles.dates}>
        <Input label="Start date (optional)" name="startDate" type="date" value={draft.startDate} onChange={(e) => set("startDate", e.target.value)} error={problems.startDate} />
        {!draft.ongoing && (
          <Input label="End date (optional)" name="endDate" type="date" value={draft.endDate} onChange={(e) => set("endDate", e.target.value)} error={problems.endDate} />
        )}
      </div>
      <Switch checked={draft.ongoing} onChange={(ongoing) => set("ongoing", ongoing)}>
        Still going on
      </Switch>
      <div className={styles.field}>
        <label htmlFor={`${id}-description`} className={styles.label}>
          Description (optional)
        </label>
        <textarea
          id={`${id}-description`}
          name="description"
          className={styles.textarea}
          rows={4}
          maxLength={DESCRIPTION_MAX}
          value={draft.description}
          onChange={(e) => set("description", e.target.value)}
          aria-invalid={problems.description ? true : undefined}
          aria-describedby={`${id}-description-note`}
        />
        <p id={`${id}-description-note`} className={problems.description ? styles.error : styles.muted}>
          {problems.description ?? `${draft.description.length}/${DESCRIPTION_MAX}`}
        </p>
      </div>
      <Input
        label="Link (optional)"
        name="url"
        inputMode="url"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="https://"
        value={draft.url}
        onChange={(e) => set("url", e.target.value)}
        error={problems.url}
      />
      <Input label="Tags (optional)" name="tags" hint="Separate them with commas." value={draft.tags} onChange={(e) => set("tags", e.target.value)} error={problems.tags} />

      <div className={styles.field}>
        <span className={styles.label}>File (optional)</span>
        {file ? (
          <div className={order.file}>
            <Icon name={picked?.failed ? "alert" : "stack"} size={20} />
            <span className={order.fileText}>
              <span className={order.fileName}>{file.name}</span>
              <span className={styles.muted} role="status">
                {picked?.failed ? "Not uploaded" : picked && !picked.id ? "Uploading…" : fileSize(file.bytes)}
              </span>
            </span>
            {picked?.failed && (
              <button type="button" className={order.fileDownload} onClick={() => void upload(picked.file, picked.key)}>
                Try again
              </button>
            )}
            <button
              type="button"
              className={styles.close}
              aria-label={`Remove ${file.name}`}
              onClick={() => {
                hold(null);
                setKept(null);
                setFileError(null);
              }}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        ) : (
          <label className={order.drop}>
            <Icon name="plus" size={20} />
            <span className={order.fileText}>
              <span className={order.fileName}>Add a file</span>
              <span className={styles.muted}>PDF, JPEG or PNG, up to 15 MB</span>
            </span>
            <input
              type="file"
              accept={FILE_TYPES.join(",")}
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        )}
        {fileError && (
          <p className={styles.error} role="alert">
            {fileError}
          </p>
        )}
        <p className={styles.muted}>Only you can open the file, even when the entry is on your profile.</p>
      </div>

      <Switch
        checked={draft.shown}
        onChange={(shown) => set("shown", shown)}
        description={sharing ? "Anyone who opens your profile can see it." : "Your Passport is private, so it stays hidden until you change that."}
      >
        Show on my profile
      </Switch>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.foot}>
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {entry ? "Save changes" : "Add to Passport"}
        </Button>
      </div>
    </form>
  );
}
