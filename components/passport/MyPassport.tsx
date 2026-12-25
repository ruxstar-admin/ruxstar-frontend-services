"use client";

import { useState } from "react";
import { CertificateCard } from "@/components/certificates/CertificateCard";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Icon, Segmented, Skeleton, Switch, Tag, useToast } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { showCertificate } from "@/lib/api/colleges";
import { fileSize } from "@/lib/api/orders";
import {
  deletePassportEntry,
  editPassportEntry,
  myPassport,
  passportEntryFile,
  setPassportPrivacy,
  type Passport,
  type PassportEntry,
  type PassportRecord,
  type PassportSection,
  type PassportVisibility,
} from "@/lib/api/passport";
import { ownRows, SECTION } from "@/lib/passport";
import { EntryForm } from "./EntryForm";
import { EntryDetails, PassportDialog, PassportViews, SourceTag } from "./views";
import order from "@/components/shop/order.module.css";
import styles from "./passport.module.css";

const WHO = [
  { value: "private", label: "Only me" },
  { value: "selected", label: "Entries I choose" },
] as const satisfies readonly { value: PassportVisibility; label: string }[];

const entriesOf = (passport: Passport) => Object.values(passport.sections).flat();

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Who sees the Passport, in one place, with what that means right now. */
function Privacy({ passport, onSaved }: { passport: Passport; onSaved: (privacy: Passport["privacy"]) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [saving, setSaving] = useState<PassportVisibility | null>(null);
  const { visibility } = passport.privacy;
  const marked = entriesOf(passport).filter((e) => e.shown).length;
  const certificates = passport.verifiedRecords.filter((r) => r.shown && r.status === "valid").length;
  const entries = `${marked} ${marked === 1 ? "entry" : "entries"}`;

  const change = async (next: PassportVisibility) => {
    if (next === visibility || saving) return;
    setSaving(next);
    try {
      onSaved(await setPassportPrivacy(next));
      toast(next === "private" ? "Your Passport is private." : "Your profile shows the entries you choose.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setSaving(null);
    }
  };

  return (
    <section className={styles.privacy} aria-labelledby="passport-privacy">
      <div className={styles.sectionHead}>
        <Icon name={visibility === "private" ? "lock" : "users"} size={20} />
        <h2 id="passport-privacy" className={styles.privacyTitle}>
          Who can see your Passport
        </h2>
      </div>
      <Segmented label="Who can see your Passport" options={WHO} value={saving ?? visibility} onChange={(next) => void change(next)} />
      <p className={styles.muted} aria-live="polite">
        {visibility === "private"
          ? marked > 0
            ? `Your entries are hidden from everyone else. ${entries} marked to show will appear if you share.`
            : "Your entries are hidden from everyone else."
          : marked > 0
            ? `${entries} on your profile. The rest are hidden.`
            : "Nothing is shared yet. Open an entry and turn on Show on my profile."}
        {certificates > 0 && ` ${certificates} ${certificates === 1 ? "certificate" : "certificates"} you chose to show ${certificates === 1 ? "is" : "are"} on your profile either way.`}
      </p>
    </section>
  );
}

/** Your entry, its private file, whether it shows, and edit and delete. */
function MyEntry({
  entry,
  sharing,
  onEdit,
  onChanged,
  onDeleted,
}: {
  entry: PassportEntry;
  sharing: boolean;
  onEdit: () => void;
  onChanged: (entry: PassportEntry) => void;
  onDeleted: () => void;
}) {
  const onSignedOut = useOnSignedOut();
  const [busy, setBusy] = useState<"file" | "show" | "delete" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Toasts sit under an open dialog, so problems show inside it.
  const run = async (what: NonNullable<typeof busy>, action: () => Promise<void>) => {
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

  const { attachment } = entry;
  return (
    <EntryDetails entry={entry}>
      {attachment && (
        <div className={order.file}>
          <Icon name="lock" size={20} />
          <span className={order.fileText}>
            <span className={order.fileName}>{attachment.name}</span>
            <span className={styles.muted}>{`${fileSize(attachment.bytes)} · Only you can open it`}</span>
          </span>
          <button
            type="button"
            className={order.fileDownload}
            disabled={busy === "file"}
            aria-busy={busy === "file"}
            onClick={() => void run("file", async () => saveFile(await passportEntryFile(entry.id), attachment.name))}
          >
            <Icon name="download" size={16} />
            {busy === "file" ? "Downloading…" : "Download"}
          </button>
        </div>
      )}
      <Switch
        checked={entry.shown}
        disabled={busy !== null}
        onChange={(shown) => void run("show", async () => onChanged(await editPassportEntry(entry.id, { shown })))}
        description={
          !sharing
            ? "Your Passport is private, so this stays hidden until you change that."
            : entry.shown
              ? "Anyone who opens your profile can see it."
              : "Only you can see it."
        }
      >
        Show on my profile
      </Switch>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {confirming ? (
        <div className={styles.confirm} role="group" aria-label="Delete this entry?">
          <p>{attachment ? "Delete this entry and its file? This can't be undone." : "Delete this entry? This can't be undone."}</p>
          <div className={styles.foot}>
            <Button variant="ghost" disabled={busy !== null} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={busy === "delete"}
              disabled={busy !== null}
              onClick={() =>
                void run("delete", async () => {
                  await deletePassportEntry(entry.id);
                  onDeleted();
                })
              }
            >
              Delete
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.foot}>
          <Button variant="ghost" disabled={busy !== null} icon={<Icon name="trash" size={18} />} onClick={() => setConfirming(true)}>
            Delete
          </Button>
          <Button variant="secondary" disabled={busy !== null} icon={<Icon name="edit" size={18} />} onClick={onEdit}>
            Edit
          </Button>
        </div>
      )}
    </EntryDetails>
  );
}

/** A certificate an institution issued: read-only, apart from whether it shows. */
function MyRecord({ record, onChanged }: { record: PassportRecord; onChanged: (shown: boolean) => void }) {
  const onSignedOut = useOnSignedOut();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (shown: boolean) => {
    setSaving(true);
    setError(null);
    try {
      onChanged((await showCertificate(record.id, shown)).shown);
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
        {record.status === "revoked" && <Tag tone="danger">Revoked</Tag>}
      </div>
      <CertificateCard c={record} />
      {record.status === "revoked" ? (
        <p className={styles.muted}>{`The institution took this certificate back, so it isn't on your profile.${record.revokeReason ? ` Reason: ${record.revokeReason}` : ""}`}</p>
      ) : (
        <Switch checked={record.shown} disabled={saving} onChange={(shown) => void toggle(shown)} description="Works on its own: it shows even while your Passport is private.">
          Show on my profile
        </Switch>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <p className={styles.muted}>Issued by your institution, so it can&apos;t be edited or deleted here.</p>
    </div>
  );
}

type Open = { mode: "add"; section: PassportSection } | { mode: "view" | "edit"; id: string };

const swapEntry = (passport: Passport, next: PassportEntry): Passport => ({
  ...passport,
  sections: { ...passport.sections, [next.section]: passport.sections[next.section].map((e) => (e.id === next.id ? next : e)) },
  timeline: passport.timeline.map((t) => (t.id === next.id ? { ...t, shown: next.shown } : t)),
});

const showRecord = (passport: Passport, id: string, shown: boolean): Passport => ({
  ...passport,
  verifiedRecords: passport.verifiedRecords.map((r) => (r.id === id ? { ...r, shown } : r)),
  timeline: passport.timeline.map((t) => (t.id === id ? { ...t, shown } : t)),
});

/** Your own Passport tab: privacy, the six sections and My Journey, with everything you can add or change. */
export function MyPassport({ journeyFirst }: { journeyFirst: boolean }) {
  const toast = useToast();
  const { data, error, reload, setData } = useLoad(myPassport, "passport");
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);

  if (!data) {
    if (error) {
      return (
        <div className={styles.failed} role="alert">
          <p>{formError(error).message}</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      );
    }
    return (
      <div className={styles.passport} aria-busy aria-label="Loading your Passport">
        <Skeleton height={148} radius={18} />
        <Skeleton height={48} radius={999} />
        <Skeleton height={96} radius={18} />
        <Skeleton height={96} radius={18} />
      </div>
    );
  }

  const saved = (message: string) => {
    close();
    toast(message, "success");
    reload();
  };
  const update = (change: (passport: Passport) => Passport) => setData((now) => now && change(now));
  const sharing = data.privacy.visibility === "selected";
  const entry = open && open.mode !== "add" ? entriesOf(data).find((e) => e.id === open.id) : undefined;
  const record = open?.mode === "view" ? data.verifiedRecords.find((r) => r.id === open.id) : undefined;

  return (
    <div className={styles.passport}>
      {error !== null && (
        <div className={styles.failed} role="alert">
          <p>This may be out of date. {formError(error).message}</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      )}
      <Privacy passport={data} onSaved={(privacy) => update((now) => ({ ...now, privacy }))} />
      <PassportViews
        start={journeyFirst ? "journey" : "sections"}
        rows={ownRows(data)}
        onOpen={(row) => setOpen({ mode: "view", id: row.id })}
        onAdd={(section) => setOpen({ mode: "add", section })}
        emptyJourney={
          <Empty title="Your journey starts here">
            <p>Add your education, work, skills and projects, and they line up here by date.</p>
            <Button variant="secondary" onClick={() => setOpen({ mode: "add", section: "education" })}>
              Add your first entry
            </Button>
          </Empty>
        }
      />
      {open?.mode === "add" && (
        <PassportDialog key="add" title="Add to your Passport" keepOpen onClose={close}>
          <EntryForm section={open.section} sharing={sharing} onSaved={() => saved("Added to your Passport.")} onCancel={close} />
        </PassportDialog>
      )}
      {open?.mode === "edit" && entry && (
        <PassportDialog key="edit" title="Edit entry" keepOpen onClose={close}>
          <EntryForm section={entry.section} entry={entry} sharing={sharing} onSaved={() => saved("Changes saved.")} onCancel={close} />
        </PassportDialog>
      )}
      {open?.mode === "view" && entry && (
        <PassportDialog key="view" title={SECTION[entry.section].label} onClose={close}>
          <MyEntry
            entry={entry}
            sharing={sharing}
            onEdit={() => setOpen({ mode: "edit", id: entry.id })}
            onChanged={(next) => update((now) => swapEntry(now, next))}
            onDeleted={() => saved("Entry deleted.")}
          />
        </PassportDialog>
      )}
      {record && (
        <PassportDialog key="record" title={SECTION[record.section].label} onClose={close}>
          <MyRecord record={record} onChanged={(shown) => update((now) => showRecord(now, record.id, shown))} />
        </PassportDialog>
      )}
    </div>
  );
}
