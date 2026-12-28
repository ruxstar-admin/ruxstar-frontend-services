"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Managed, NotVerifiedNote } from "@/components/institutions/manage";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Input, Tag, useToast, type TagTone } from "@/components/ui";
import { Failed, Loading, TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import {
  approveRequest,
  askCorrection,
  joinRequests,
  rejectRequest,
  type CorrectionField,
  type Institution,
  type RosterMatch,
  type StudentLink,
} from "@/lib/api/institutions";
import { fieldNames, manageHref, REASON_MAX, scopeText } from "@/lib/institutions";
import { dateText } from "@/lib/passport";
import { ago, exact, istDate } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";
import records from "@/components/records/records.module.css";

const REASON_MIN = 5;
const CORRECTABLE: CorrectionField[] = ["rollNo", "course", "batch", "year", "enrollmentStart", "enrollmentEnd"];

const MATCH: Record<RosterMatch["status"], { label: string; tone: TagTone }> = {
  match: { label: "Matches your roster", tone: "success" },
  mismatch: { label: "Differs from your roster", tone: "warning" },
  ambiguous: { label: "Matches more than one row", tone: "danger" },
  no_roster: { label: "Not checked", tone: "neutral" },
};

function matchText(m: RosterMatch): string | null {
  if (m.status === "match") {
    return [m.studentName && `Listed as ${m.studentName}.`, m.courseEndDate && `Course ends ${dateText(m.courseEndDate)}.`].filter(Boolean).join(" ") || null;
  }
  if (m.status === "ambiguous") return `${m.candidateCount} rows fit this student, so it can't be approved yet. Fix the roster, or ask for a correction.`;
  if (m.status === "mismatch" && m.mismatchedFields.length) return `Different: ${fieldNames(m.mismatchedFields)}. Check before you approve.`;
  return m.status === "no_roster" ? "You have no roster to check this against." : m.reason;
}

function Details({ link }: { link: StudentLink }) {
  const facts = [
    ["Roll number", link.rollNo],
    ["Course", link.course],
    ["Batch", link.batch],
    ["Year", link.year],
    ["Started", link.enrollmentStart && dateText(link.enrollmentStart)],
    ["Course ends", link.enrollmentEnd && dateText(link.enrollmentEnd)],
  ].filter(([, value]) => value);
  return (
    <dl className={records.facts}>
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      <div className={records.wide}>
        <dt>Lets you see, once approved</dt>
        <dd>{`${scopeText(link.consentScope)}${link.consentExpiresAt ? `, until ${dateText(istDate(link.consentExpiresAt))}` : ""}`}</dd>
      </div>
    </dl>
  );
}

type Doing = "approve" | "correct" | "reject";

function Request({ institution, link, onDone }: { institution: Institution; link: StudentLink; onDone: (message: string, next?: StudentLink) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [doing, setDoing] = useState<Doing | null>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [fields, setFields] = useState<CorrectionField[]>([]);
  const [endDate, setEndDate] = useState("");
  const key = useRef(newIdempotencyKey());
  const open = institution.status === "verified";
  const waiting = link.status === "correction_requested";
  const match = link.rosterMatch;
  const today = istDate();
  const short = reason.trim().length < REASON_MIN;
  const badDate = endDate !== "" && endDate < today;
  const matchLine = match && matchText(match);

  const run = async () => {
    setBusy(true);
    const name = link.user.name;
    try {
      if (doing === "approve") {
        await approveRequest(institution.id, link.id, endDate || undefined, key.current);
        onDone(`${name} is linked as a student and was told.`);
      } else if (doing === "correct") {
        const next = await askCorrection(institution.id, link.id, { reason: reason.trim(), ...(fields.length ? { fields } : {}) }, key.current);
        setDoing(null);
        setReason("");
        onDone(`${name} was asked to correct it.`, next);
      } else {
        await rejectRequest(institution.id, link.id, reason.trim(), key.current);
        onDone(`Turned down. ${name} was told.`);
      }
      key.current = newIdempotencyKey();
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const start = (next: Doing) => {
    setReason("");
    setDoing(next);
  };
  const cancel = (
    <Button variant="ghost" disabled={busy} onClick={() => setDoing(null)}>
      Cancel
    </Button>
  );

  return (
    <li className={vendor.card}>
      <div className={vendor.row}>
        <Avatar name={link.user.name} url={link.user.avatarUrl} size={44} />
        <span className={vendor.rowText}>
          <Link href={`/u/${link.user.username ?? link.user.id}`} className={vendor.rowTitle}>
            {link.user.name}
          </Link>
          <span className={vendor.muted} title={exact(link.requestedAt)}>{`asked ${ago(link.requestedAt)}`}</span>
        </span>
      </div>
      <Details link={link} />
      {waiting ? (
        <>
          <div>
            <Tag tone="warning">Waiting for the student</Tag>
          </div>
          <p className={vendor.muted}>{`You asked for a correction${link.correctionFields.length ? ` (${fieldNames(link.correctionFields)})` : ""}${link.reason ? `: ${link.reason}` : "."}`}</p>
        </>
      ) : (
        match && (
          <>
            <div>
              <Tag tone={MATCH[match.status].tone}>{MATCH[match.status].label}</Tag>
            </div>
            {matchLine && <p className={vendor.muted}>{matchLine}</p>}
          </>
        )
      )}

      {doing === "approve" && (
        <div className={vendor.form}>
          <Input
            label="Course ends on (optional)"
            type="date"
            min={today}
            value={endDate}
            error={badDate ? "Today or later." : undefined}
            hint={match?.status === "match" && match.courseEndDate ? `Left empty, your roster's date is used: ${dateText(match.courseEndDate)}.` : "Their link and your access end after this day."}
            onChange={(e) => setEndDate(e.target.value)}
          />
          <p className={vendor.muted}>{`${link.user.name} becomes a student here, and any link to another institution ends.`}</p>
          <div className={vendor.actions}>
            <Button loading={busy} disabled={badDate} onClick={() => void run()}>
              Approve
            </Button>
            {cancel}
          </div>
        </div>
      )}
      {doing === "correct" && (
        <div className={vendor.form}>
          <div className={vendor.field} role="group" aria-label="What to check">
            <span className={vendor.label}>What should they check? (optional)</span>
            <div className={vendor.chips}>
              {CORRECTABLE.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={vendor.chip}
                  aria-pressed={fields.includes(f)}
                  onClick={() => setFields(fields.includes(f) ? fields.filter((x) => x !== f) : [...fields, f])}
                >
                  {fieldNames([f])}
                </button>
              ))}
            </div>
          </div>
          <TextArea label="What's wrong? (they see it)" value={reason} max={REASON_MAX} placeholder="For example: this roll number is in another batch." onChange={setReason} />
          <div className={vendor.actions}>
            <Button loading={busy} disabled={short} onClick={() => void run()}>
              Ask for a correction
            </Button>
            {cancel}
          </div>
        </div>
      )}
      {doing === "reject" && (
        <div className={vendor.form}>
          <TextArea label="Why? (they see it)" value={reason} max={REASON_MAX} placeholder="For example: we couldn't find this roll number." onChange={setReason} />
          <div className={vendor.actions}>
            <Button variant="danger" loading={busy} disabled={short} onClick={() => void run()}>
              Turn down
            </Button>
            {cancel}
          </div>
        </div>
      )}
      {doing === null && !waiting && (
        <div className={vendor.actions}>
          <Button disabled={!open || match?.status === "ambiguous"} onClick={() => start("approve")}>
            Approve
          </Button>
          <Button variant="secondary" disabled={!open} onClick={() => start("correct")}>
            Ask for a correction
          </Button>
          <Button variant="ghost" disabled={!open} onClick={() => start("reject")}>
            Turn down
          </Button>
        </div>
      )}
    </li>
  );
}

function Requests({ institution }: { institution: Institution }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => joinRequests(institution.id, cursor), [institution.id]);
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={2} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={vendor.muted}>No one is waiting. Students who ask to join show up here, and you hear about each one.</p>;
  return (
    <>
      <ul className={styles.list}>
        {items.map((link) => (
          <Request
            key={link.id}
            institution={institution}
            link={link}
            onDone={(message, next) => {
              toast(message, "success");
              setItems((list) => (next ? list.map((x) => (x.id === next.id ? next : x)) : list.filter((x) => x.id !== link.id)));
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

/** Students waiting to be linked, newest first, checked against the roster: approve, send back for a correction, or turn down. */
export function RequestsScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <h1 className={vendor.title}>Join requests</h1>
          <NotVerifiedNote institution={i} />
          <p className={vendor.muted}>
            {"Each one is checked against your "}
            <Link href={manageHref(i, "roster")}>student roster</Link>
            {". A student is linked to one institution at a time: approving them here ends their link to any other."}
          </p>
          <Requests institution={i} />
        </>
      )}
    </Managed>
  );
}
