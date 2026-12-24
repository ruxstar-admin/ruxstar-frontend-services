"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Needs, useCan } from "@/components/admin/AdminFrame";
import { Failed, Fact, ReasonForm, date, styles } from "@/components/admin/parts";
import { InstitutionMark } from "@/components/institutions/InstitutionRow";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { Button, ButtonLink, Card, Icon, Input, Skeleton, Tag, useToast } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import {
  consoleInstitution,
  rejectInstitution,
  restoreInstitution,
  setInstitutionShare,
  suspendInstitution,
  verifyInstitution,
  type ConsoleInstitution,
  type ConsoleRep,
  type SharePatch,
} from "@/lib/api/institutions";
import { REP_LABEL, STATUS_LABEL, cardLine, institutionHref, plural, websiteOf, windowText } from "@/lib/institutions";
import { RepDetail } from "../../institution-reps/rep";
import { Money } from "./money";
import { WelcomeKitSection } from "./welcome-kit";

type Move = "verify" | "reject" | "suspend" | "restore";

const MOVED: Record<Move, string> = {
  verify: "Verified. Its page is public and the person who asked was told.",
  reject: "Turned down. The person who asked was told why.",
  suspend: "Put on hold. It left the public list and its representatives were told why.",
  restore: "Hold lifted. It is public again and its representatives were told.",
};

/** Verifying or turning down a waiting institution, and putting a verified one on hold or lifting it. */
function StatusActions({ i, onChanged }: { i: ConsoleInstitution; onChanged: (next: ConsoleInstitution) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("institutions.manage");
  const [asking, setAsking] = useState<"reject" | "suspend" | null>(null);
  const [busy, setBusy] = useState<Move | null>(null);
  const keys = useRef<Record<Move, string>>({ verify: newIdempotencyKey(), reject: newIdempotencyKey(), suspend: newIdempotencyKey(), restore: newIdempotencyKey() });
  if (!canManage || i.status === "rejected") return null;

  async function run(move: Move, reason = "") {
    setBusy(move);
    try {
      const key = keys.current[move];
      const next =
        move === "verify"
          ? await verifyInstitution(i.id, key)
          : move === "reject"
            ? await rejectInstitution(i.id, reason, key)
            : move === "suspend"
              ? await suspendInstitution(i.id, reason, key)
              : await restoreInstitution(i.id, key);
      keys.current[move] = newIdempotencyKey();
      setAsking(null);
      onChanged(next);
      toast(MOVED[move], "success");
    } catch (err) {
      if (!keepIdempotencyKey(err)) keys.current[move] = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(null);
    }
  }

  if (asking) {
    return (
      <ReasonForm
        prompt={
          asking === "reject"
            ? "Why isn't it verified? The person who asked sees this and can change the page."
            : "Why is it going on hold? Its representatives see this. It leaves the public list, takes no students, and purchases meanwhile earn no share."
        }
        placeholder={asking === "reject" ? "For example: we couldn't find this registration number." : "For example: reports of fake student links."}
        confirm={asking === "reject" ? "Turn down" : "Put on hold"}
        busy={busy === asking}
        onCancel={() => setAsking(null)}
        onSubmit={(reason) => run(asking, reason)}
      />
    );
  }
  return (
    <div className={styles.actions}>
      {i.status === "pending" && (
        <>
          <span className={styles.muted}>Its representatives are checked one by one below.</span>
          <Button variant="secondary" disabled={!!busy} onClick={() => setAsking("reject")}>
            Turn down
          </Button>
          <Button loading={busy === "verify"} disabled={!!busy} icon={<Icon name="check" size={18} />} onClick={() => run("verify")}>
            Verify
          </Button>
        </>
      )}
      {i.status === "verified" && (
        <Button variant="danger" disabled={!!busy} onClick={() => setAsking("suspend")}>
          Put on hold
        </Button>
      )}
      {i.status === "suspended" && (
        <Button loading={busy === "restore"} disabled={!!busy} onClick={() => run("restore")}>
          Lift the hold
        </Button>
      )}
    </div>
  );
}

const SHARE_MAX = 100;
const WINDOW_MIN = 1;
const WINDOW_MAX = 3650;
const whole = (text: string) => (/^\d+$/.test(text) ? Number(text) : null);

/** The share of Ruxstar's commission and how long after a student's first link it is earned. Applies from now on. */
function Share({ i, onChanged }: { i: ConsoleInstitution; onChanged: (next: ConsoleInstitution) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("institutions.manage");
  const [editing, setEditing] = useState(false);
  const [percent, setPercent] = useState(String(i.sharePercent));
  const [days, setDays] = useState(String(i.windowDays));
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());
  const p = whole(percent);
  const d = whole(days);
  const percentProblem = p === null || p > SHARE_MAX ? "0 to 100." : null;
  const daysProblem = d === null || d < WINDOW_MIN || d > WINDOW_MAX ? "1 to 3650 days." : null;
  const body: SharePatch = { ...(p !== null && p !== i.sharePercent ? { sharePercent: p } : {}), ...(d !== null && d !== i.windowDays ? { windowDays: d } : {}) };
  const changed = Object.keys(body).length > 0;

  async function save() {
    if (percentProblem || daysProblem || !changed) return;
    setBusy(true);
    try {
      const next = await setInstitutionShare(i.id, body, key.current);
      key.current = newIdempotencyKey();
      setEditing(false);
      onChanged(next);
      toast("Saved. Shares booked from now on use it.", "success");
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.group}>
      <h2 className={styles.subtitle}>Share</h2>
      {editing ? (
        <form
          className={styles.reason}
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <Input label="Share of Ruxstar's commission (%)" inputMode="numeric" value={percent} maxLength={3} error={percentProblem ?? undefined} onChange={(e) => setPercent(e.target.value.replace(/\D/g, ""))} />
          <Input
            label="Earned for (days after a student's first link)"
            inputMode="numeric"
            value={days}
            maxLength={4}
            hint={d !== null && !daysProblem ? windowText(d) : undefined}
            error={daysProblem ?? undefined}
            onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))}
          />
          <div className={styles.actions}>
            <span className={styles.muted}>Shares already booked keep theirs.</span>
            <Button variant="ghost" disabled={busy} onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy} disabled={!!percentProblem || !!daysProblem || !changed}>
              Save
            </Button>
          </div>
        </form>
      ) : (
        <>
          <dl className={styles.facts}>
            <Fact label="Share of Ruxstar's commission" value={`${i.sharePercent}%`} />
            <Fact label="Earned for" value={`${windowText(i.windowDays)} after a student's first link`} />
          </dl>
          {canManage && (
            <div className={styles.actions}>
              <Button
                variant="secondary"
                onClick={() => {
                  setPercent(String(i.sharePercent));
                  setDays(String(i.windowDays));
                  setEditing(true);
                }}
              >
                Change
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Reps({ i, onChanged }: { i: ConsoleInstitution; onChanged: (reps: ConsoleRep[]) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  if (i.representatives.length === 0) return <p className={styles.muted}>No representatives.</p>;
  return (
    <ul className={styles.list}>
      {i.representatives.map((r) => {
        const expanded = open === r.id;
        const tag = REP_LABEL[r.status];
        return (
          <li key={r.id} className={styles.item} data-open={expanded || undefined}>
            <button type="button" className={styles.row} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : r.id)}>
              <Avatar name={r.user.name} url={r.user.avatarUrl} size={40} />
              <span className={styles.whoRow}>
                <span className={styles.name}>{r.user.name}</span>
                <span className={`${styles.muted} ${styles.line}`}>{r.designation}</span>
              </span>
              <Tag tone={tag.tone}>{tag.label}</Tag>
              <Icon name="chevron-down" size={20} className={styles.chevron} />
            </button>
            {expanded && <RepDetail rep={r} onChanged={(next) => onChanged(i.representatives.map((x) => (x.id === next.id ? next : x)))} />}
          </li>
        );
      })}
    </ul>
  );
}

/** One institution for the Ruxstar team: what it says about itself, verifying it, its representatives, share, money and statements. */
export function InstitutionCaseScreen({ id }: { id: string }) {
  const canAudit = useCan("audit.view");
  const { data: i, error, reload, setData } = useLoad(() => consoleInstitution(id), id);
  const badge = i && STATUS_LABEL[i.status];
  const website = i?.website ? websiteOf(i.website) : null;

  return (
    <Needs need="institutions.view">
      <div className={styles.page}>
        <div>
          <ButtonLink href="/admin/institutions" variant="ghost" icon={<Icon name="arrow-left" size={18} />}>
            Institutions
          </ButtonLink>
        </div>

        {error && !i ? (
          <Failed error={error} onRetry={reload} />
        ) : !i || !badge ? (
          <Skeleton height={420} radius={16} />
        ) : (
          <Card as="section" padding="lg" className={styles.page}>
            <div className={styles.head}>
              <div className={styles.row} data-disabled>
                <InstitutionMark name={i.name} logo={i.logo} large />
                <div>
                  <h1 className={styles.title}>{i.name}</h1>
                  <p className={styles.muted}>{cardLine(i)}</p>
                </div>
              </div>
              <div className={styles.tags}>
                <Tag tone={badge.tone}>{badge.label}</Tag>
              </div>
            </div>
            {i.reason && i.status !== "verified" && i.status !== "pending" && (
              <p className={styles.note} data-tone="danger">
                {`Reason they saw: ${i.reason}`}
              </p>
            )}

            <dl className={styles.facts}>
              <Fact label="Address" value={i.address} />
              <Fact
                label="Website"
                value={website ? <a href={website} target="_blank" rel="noreferrer noopener">{`${i.website} ›`}</a> : (i.website ?? "Not given")}
              />
              <Fact label="Registration number" value={i.registrationNo ?? "Not given"} warn={!i.registrationNo} />
              <Fact label="Asked by" value={<Link href={`/admin/users/${i.createdBy.id}`}>{`${i.createdBy.name} ›`}</Link>} />
              <Fact label="Asked" value={date(i.createdAt)} />
              {i.verifiedAt && <Fact label="First verified" value={date(i.verifiedAt)} />}
              <Fact label="Students" value={plural(i.studentCount, "linked student")} />
              <Fact label="Clubs" value={String(i.clubCount)} />
            </dl>

            {i.about && (
              <section className={styles.group}>
                <h2 className={styles.subtitle}>About</h2>
                <p className={styles.text}>{i.about}</p>
              </section>
            )}

            <StatusActions i={i} onChanged={setData} />

            <section className={styles.group}>
              <h2 className={styles.subtitle}>Representatives</h2>
              <Reps i={i} onChanged={(representatives) => setData({ ...i, representatives })} />
            </section>

            <Share i={i} onChanged={setData} />

            <Money i={i} onChanged={reload} />

            <WelcomeKitSection i={i} />

            <div className={styles.actions}>
              {i.communityId && (
                <ButtonLink href={institutionHref(i)} variant="ghost" icon={<Icon name="share" size={18} />}>
                  Open its community
                </ButtonLink>
              )}
              <ButtonLink href={`/admin/ambassadors?institutionId=${i.id}`} variant="ghost" icon={<Icon name="star" size={18} />}>
                Its campus ambassadors
              </ButtonLink>
              {canAudit && (
                <ButtonLink href={`/admin/audit?target=${i.id}`} variant="ghost" icon={<Icon name="clock" size={18} />}>
                  History for this institution
                </ButtonLink>
              )}
            </div>
          </Card>
        )}
      </div>
    </Needs>
  );
}
