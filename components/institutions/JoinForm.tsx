"use client";

import { useState } from "react";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Input } from "@/components/ui";
import { formError } from "@/lib/api/account";
import type { ConsentScope, InstitutionType, JoinInput, StudentLink } from "@/lib/api/institutions";
import { BATCH_MAX, COURSE_MAX, fieldNames, placeWord, ROLL_MAX, SCOPES, scopeText } from "@/lib/institutions";
import { dateText } from "@/lib/passport";
import { istDate } from "@/lib/time";
import styles from "./institutions.module.css";
import vendor from "@/components/vendor/vendor.module.css";
import records from "@/components/records/records.module.css";

type Sent = Pick<StudentLink, "rollNo" | "course" | "batch" | "year" | "enrollmentStart" | "enrollmentEnd" | "consentScope" | "consentExpiresAt" | "reason" | "correctionFields">;

/** Everything the API takes, with null for what was left out, so sending it again clears a field too. */
export interface JoinDetails {
  rollNo: string;
  course: string;
  batch: string;
  year: number | null;
  enrollmentStart: string | null;
  enrollmentEnd: string | null;
  consentScope: ConsentScope[];
  consentExpiresAt: string | null;
}

/** A first request leaves out what wasn't given. */
export const joinInput = ({ year, enrollmentStart, enrollmentEnd, ...rest }: JoinDetails): JoinInput => ({
  ...rest,
  ...(year ? { year } : {}),
  ...(enrollmentStart ? { enrollmentStart } : {}),
  ...(enrollmentEnd ? { enrollmentEnd } : {}),
});

/** What the API reads from "Stop sharing after": the end of that day in India. */
export const consentEnd = (until: string) => (until ? new Date(`${until}T23:59:59+05:30`).toISOString() : null);

export const consentProblems = (scope: ConsentScope[], until: string) => ({
  scope: scope.length ? undefined : "Choose at least one.",
  until: until && until < istDate() ? "Today or later." : undefined,
});

/** What the college may see, and until when. */
export function ConsentFields({
  institution,
  scope,
  onScope,
  until,
  onUntil,
  errors,
}: {
  institution: { name: string };
  scope: ConsentScope[];
  onScope: (scope: ConsentScope[]) => void;
  until: string;
  onUntil: (until: string) => void;
  errors: { scope?: string; until?: string };
}) {
  return (
    <>
        <fieldset className={records.checks}>
          <legend>{`What ${institution.name} can see while you're its student`}</legend>
          {SCOPES.map((s) => (
            <label key={s.value} className={records.check}>
              <input
                type="checkbox"
                checked={scope.includes(s.value)}
                onChange={(e) => onScope(e.target.checked ? [...scope, s.value] : scope.filter((x) => x !== s.value))}
              />
              <span className={records.checkText}>
                <span>{s.label}</span>
                <span className={records.muted}>{s.line}</span>
              </span>
            </label>
          ))}
          {errors.scope && (
            <p className={records.error} role="alert">
              {errors.scope}
            </p>
          )}
        </fieldset>
        <Input
          label="Stop sharing after (optional)"
          type="date"
          min={istDate()}
          value={until}
          error={errors.until}
          hint="Leave it empty to share until you leave or your course ends. You can withdraw it any time from your Passport."
          onChange={(e) => onUntil(e.target.value)}
        />
    </>
  );
}

/**
 * Asks a college to link you as its student: your details, what it may see and until when, then a review before it goes.
 * With `request`, the one it sent back for a correction, to change and send again.
 */
export function JoinForm({
  institution,
  request,
  onSend,
  onCancel,
}: {
  institution: { name: string; type: InstitutionType };
  request?: Sent;
  /** Sends it; whatever it throws shows here. */
  onSend: (details: JoinDetails) => Promise<void>;
  onCancel: () => void;
}) {
  const onSignedOut = useOnSignedOut();
  const [rollNo, setRollNo] = useState(request?.rollNo ?? "");
  const [course, setCourse] = useState(request?.course ?? "");
  const [batch, setBatch] = useState(request?.batch ?? "");
  const [year, setYear] = useState(request?.year?.toString() ?? "");
  const [start, setStart] = useState(request?.enrollmentStart ?? "");
  const [end, setEnd] = useState(request?.enrollmentEnd ?? "");
  const [scope, setScope] = useState<ConsentScope[]>(request?.consentScope ?? ["profile"]);
  const [until, setUntil] = useState(request?.consentExpiresAt ? istDate(request.consentExpiresAt) : "");
  const [tried, setTried] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const word = placeWord(institution.type);

  const yearNumber = Number(year);
  const problems = {
    rollNo: rollNo.trim() ? undefined : "Enter your roll number.",
    course: course.trim() ? undefined : "Enter your course.",
    batch: batch.trim() ? undefined : "Enter your batch.",
    year: year && !(yearNumber >= 1 && yearNumber <= 10) ? "1 to 10." : undefined,
    end: start && end && end < start ? "After the start." : undefined,
    ...consentProblems(scope, until),
  };
  const shown = tried ? problems : ({} as Partial<typeof problems>);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await onSend({
        rollNo: rollNo.trim(),
        course: course.trim(),
        batch: batch.trim(),
        year: year ? yearNumber : null,
        enrollmentStart: start || null,
        enrollmentEnd: end || null,
        consentScope: scope,
        consentExpiresAt: consentEnd(until),
      });
    } catch (err) {
      if (!onSignedOut(err)) setError(formError(err).message);
      setBusy(false);
    }
  };

  if (reviewing) {
    const facts = [
      ["Roll number", rollNo],
      ["Course", course],
      ["Batch", batch],
      ["Year", year],
      ["Start date", start && dateText(start)],
      ["End date", end && dateText(end)],
    ].filter(([, value]) => value);
    return (
      <div className={styles.panel}>
        <h2 className={records.heading}>{`Check, then ask ${institution.name}`}</h2>
        <dl className={records.facts}>
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          <div className={records.wide}>
            <dt>It can see, once it approves you</dt>
            <dd>{scopeText(scope)}</dd>
          </div>
          <div className={records.wide}>
            <dt>Until</dt>
            <dd>{until ? `${dateText(until)}, or when you leave or your course ends` : "You leave, your course ends, or you withdraw it"}</dd>
          </div>
        </dl>
        <p className={styles.line}>
          {`It stays pending until its representatives approve you, and they see none of this from your Passport before that. Approval makes it your current ${word} and ends your link to any other.`}
        </p>
        {error && (
          <p className={records.error} role="alert">
            {error}
          </p>
        )}
        <div className={vendor.actions}>
          <Button loading={busy} onClick={() => void send()}>
            {request ? "Confirm and send again" : "Confirm and ask"}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => setReviewing(false)}>
            Change something
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      className={styles.panel}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!Object.values(problems).some(Boolean)) setReviewing(true);
      }}
    >
      <h2 className={records.heading}>{request ? "Correct your request" : `Set ${institution.name} as your current ${word}`}</h2>
      {request ? (
        <p>
          {`${request.reason ?? "Its representatives asked you to check your details."}${request.correctionFields.length ? ` Please check: ${fieldNames(request.correctionFields)}.` : ""}`}
        </p>
      ) : (
        <p className={styles.line}>Its representatives check these against their own list. Following it or joining its events doesn&apos;t give it any access.</p>
      )}
      <div className={styles.split}>
        <Input label="Roll number" value={rollNo} maxLength={ROLL_MAX} autoComplete="off" error={shown.rollNo} onChange={(e) => setRollNo(e.target.value)} />
        <Input label="Course" value={course} maxLength={COURSE_MAX} placeholder="B.Tech CSE" error={shown.course} onChange={(e) => setCourse(e.target.value)} />
        <Input label="Batch" value={batch} maxLength={BATCH_MAX} placeholder="2023-27" error={shown.batch} onChange={(e) => setBatch(e.target.value)} />
        <Input
          label="Year (optional)"
          value={year}
          inputMode="numeric"
          maxLength={2}
          error={shown.year}
          onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))}
        />
        <Input label="Started on (optional)" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        <Input label="Course ends on (optional)" type="date" value={end} error={shown.end} onChange={(e) => setEnd(e.target.value)} />
      </div>
      <ConsentFields institution={institution} scope={scope} onScope={setScope} until={until} onUntil={setUntil} errors={shown} />
      <div className={vendor.actions}>
        <Button type="submit">Review</Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
