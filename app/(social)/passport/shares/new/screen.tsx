"use client";

import { useRef, useState } from "react";
import { Empty } from "@/components/social/PostList";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { Button, ButtonLink, Icon, Input, Switch } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { myPassport, type Passport } from "@/lib/api/passport";
import { createPassportShare, SHARE_DAYS_MAX, SHARE_ITEMS_MAX, SHARE_LABEL_MAX, type CreatedShare, type ShareInput } from "@/lib/api/passport-shares";
import { dateText, SECTION, SECTIONS } from "@/lib/passport";
import { plural } from "@/lib/institutions";
import { kindLabel } from "@/lib/records";
import { exact } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import certificates from "@/components/certificates/certificates.module.css";
import records from "@/components/records/records.module.css";
import styles from "@/components/passport/passport.module.css";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const LENGTHS = [
  { value: "hour", label: "1 hour", ms: HOUR },
  { value: "day", label: "1 day", ms: DAY },
  { value: "week", label: "7 days", ms: 7 * DAY },
  { value: "month", label: "30 days", ms: 30 * DAY },
] as const;
type Length = (typeof LENGTHS)[number]["value"] | "custom";

/** A `datetime-local` value, read as India time wherever the browser is. */
const istMoment = (local: string) => (local ? new Date(`${local}:00+05:30`) : null);

/** The QR code and link, shown this once: the API keeps only a hash of the link. */
function Made({ made, onAgain }: { made: CreatedShare; onAgain: () => void }) {
  const [note, setNote] = useState<string | null>(null);
  const { share, shareUrl, qrDataUrl } = made;
  const copy = () =>
    navigator.clipboard.writeText(shareUrl).then(
      () => setNote("Link copied."),
      () => setNote("Couldn't copy. Select the link above instead."),
    );
  return (
    <div className={styles.sharedItem}>
      <h2 className={certificates.sectionTitle}>Your temporary QR is ready</h2>
      <img className={styles.shareQr} src={qrDataUrl} alt="QR code that opens the shared items" width={280} height={280} />
      <p className={styles.shareLink}>{shareUrl}</p>
      <p>{`${plural(share.entryIds.length + share.recordIds.length, "item")}, ${share.allowDownload ? "files can be downloaded" : "view only"}. Works from ${exact(share.startsAt)} until ${exact(share.endsAt)}.`}</p>
      <p className={vendor.note}>
        <Icon name="alert" size={18} />
        <span>Save or send it now: the QR code and link aren&apos;t shown again. Anyone who has them can open the items until it ends or you revoke it.</span>
      </p>
      <div className={vendor.actions}>
        <Button icon={<Icon name="copy" size={18} />} onClick={() => void copy()}>
          Copy link
        </Button>
        <a className={vendor.chip} href={qrDataUrl} download="ruxstar-passport-qr.png" style={{ textDecoration: "none" }}>
          <Icon name="download" size={16} /> Save QR
        </a>
        <ButtonLink href="/passport/shares" variant="ghost">
          See or revoke links
        </ButtonLink>
        <Button variant="ghost" onClick={onAgain}>
          Make another
        </Button>
      </div>
      {note && (
        <p className={vendor.muted} role="status">
          {note}
        </p>
      )}
    </div>
  );
}

function Check({ checked, disabled, title, line, onChange }: { checked: boolean; disabled: boolean; title: string; line: string; onChange: (on: boolean) => void }) {
  return (
    <label className={records.check}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className={records.checkText}>
        <span>{title}</span>
        {line && <span className={records.muted}>{line}</span>}
      </span>
    </label>
  );
}

function Form({ passport, record, onMade }: { passport: Passport; record?: string; onMade: (made: CreatedShare) => void }) {
  const onSignedOut = useOnSignedOut();
  const valid = passport.verifiedRecords.filter((r) => r.status === "valid");
  const entries = SECTIONS.flatMap((s) => passport.sections[s.value]);
  const [recordIds, setRecordIds] = useState<string[]>(valid.filter((r) => r.id === record).map((r) => r.id));
  const [entryIds, setEntryIds] = useState<string[]>([]);
  const [length, setLength] = useState<Length>("day");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [allowDownload, setAllowDownload] = useState(false);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The last request, sent again as it was after a lost connection, so one tap never makes two links. */
  const last = useRef<{ choices: string; body: ShareInput } | null>(null);
  const count = recordIds.length + entryIds.length;
  const full = count >= SHARE_ITEMS_MAX;
  const flip = (list: string[], id: string, on: boolean) => (on ? [...list, id] : list.filter((x) => x !== id));

  const timesProblem = (): string | null => {
    if (length !== "custom") return null;
    const start = istMoment(from)?.getTime() ?? Date.now();
    const end = istMoment(to)?.getTime();
    if (!end) return "Pick when it ends.";
    if (end <= Date.now()) return "The end has to be later than now.";
    if (end <= start) return "The end has to be after the start.";
    if (end - start > SHARE_DAYS_MAX * DAY) return `At most ${SHARE_DAYS_MAX} days.`;
    return null;
  };

  const make = async () => {
    const problem = count === 0 ? "Pick at least one item." : timesProblem();
    setError(problem);
    if (problem) return;
    const choices = JSON.stringify([recordIds, entryIds, length, from, to, allowDownload, label]);
    if (last.current?.choices !== choices) {
      const preset = LENGTHS.find((l) => l.value === length);
      const start = preset ? null : istMoment(from);
      last.current = {
        choices,
        body: {
          recordIds,
          entryIds,
          allowDownload,
          endsAt: (preset ? new Date(Date.now() + preset.ms) : istMoment(to)!).toISOString(),
          ...(start ? { startsAt: start.toISOString() } : {}),
          ...(label.trim() ? { label: label.trim() } : {}),
        },
      };
    }
    setBusy(true);
    try {
      onMade(await createPassportShare(last.current.body));
    } catch (err) {
      if (!onSignedOut(err)) setError(formError(err).message);
      setBusy(false);
    }
  };

  if (valid.length + entries.length === 0) {
    return (
      <Empty title="Nothing to share yet">
        <p>Add something to your Passport first, or wait for your college to issue a record.</p>
      </Empty>
    );
  }
  return (
    <form
      className={vendor.form}
      onSubmit={(e) => {
        e.preventDefault();
        void make();
      }}
    >
      <p className={vendor.muted}>Only what you tick is shared. For records that includes marks, feedback and the PDF.</p>
      {valid.length > 0 && (
        <fieldset className={records.checks}>
          <legend>Verified records</legend>
          {valid.map((r) => (
            <Check
              key={r.id}
              title={r.title}
              line={[kindLabel(r.kind), r.college.name, dateText(r.issuedOn), r.pdf && "with PDF"].filter(Boolean).join(" · ")}
              checked={recordIds.includes(r.id)}
              disabled={full && !recordIds.includes(r.id)}
              onChange={(on) => setRecordIds(flip(recordIds, r.id, on))}
            />
          ))}
        </fieldset>
      )}
      {entries.length > 0 && (
        <fieldset className={records.checks}>
          <legend>Your own entries</legend>
          {entries.map((e) => (
            <Check
              key={e.id}
              title={e.title}
              line={[SECTION[e.section].label, e.organization, e.attachment && "with file"].filter(Boolean).join(" · ")}
              checked={entryIds.includes(e.id)}
              disabled={full && !entryIds.includes(e.id)}
              onChange={(on) => setEntryIds(flip(entryIds, e.id, on))}
            />
          ))}
        </fieldset>
      )}
      <div className={vendor.field} role="group" aria-label="How long it works">
        <span className={vendor.label}>How long it works</span>
        <div className={vendor.chips}>
          {LENGTHS.map((l) => (
            <button key={l.value} type="button" className={vendor.chip} aria-pressed={length === l.value} onClick={() => setLength(l.value)}>
              {l.label}
            </button>
          ))}
          <button type="button" className={vendor.chip} aria-pressed={length === "custom"} onClick={() => setLength("custom")}>
            Pick times
          </button>
        </div>
      </div>
      {length === "custom" && (
        <div className={vendor.pair} data-even>
          <Input label="Starts (empty for now)" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input label="Ends" type="datetime-local" value={to} hint={`India time, at most ${SHARE_DAYS_MAX} days.`} onChange={(e) => setTo(e.target.value)} />
        </div>
      )}
      <Switch
        checked={allowDownload}
        onChange={setAllowDownload}
        description={allowDownload ? "People can save the files." : "View only: files open on the page with a watermark and can't be downloaded there."}
      >
        Allow downloads
      </Switch>
      <Input label="Name for you (optional)" value={label} maxLength={SHARE_LABEL_MAX} placeholder="Internship interview" hint="People who open the link see it too." onChange={(e) => setLabel(e.target.value)} />
      <p className={vendor.faint}>Screenshots can&apos;t be blocked. Items carry a watermark, and you see when the link is opened.</p>
      {error && (
        <p className={vendor.error} role="alert">
          {error}
        </p>
      )}
      <div className={vendor.actions}>
        <Button type="submit" loading={busy}>
          {count ? `Generate QR for ${plural(count, "item")}` : "Generate QR"}
        </Button>
        <ButtonLink href="/passport/shares" variant="ghost">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}

/** Pick records, how long and whether files can be saved, then get a QR code and link. */
export function NewShareScreen({ record }: { record?: string }) {
  const me = useMe();
  const { data, error, reload } = useLoad(myPassport, "passport");
  const [made, setMade] = useState<CreatedShare | null>(null);
  return (
    <div className={vendor.page}>
      <Back href={me ? `/u/${me.username ?? me.id}#passport` : "/feed"}>Passport</Back>
      <h1 className={vendor.title}>Generate temporary QR</h1>
      {made ? (
        <Made made={made} onAgain={() => setMade(null)} />
      ) : error && !data ? (
        <Failed error={error} onRetry={reload} />
      ) : !data ? (
        <Loading rows={3} />
      ) : (
        <Form passport={data} record={record} onMade={setMade} />
      )}
    </div>
  );
}
