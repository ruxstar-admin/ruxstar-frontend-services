"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ReasonForm } from "@/components/admin/parts";
import { StudentPicker, type Picked } from "@/components/communities/MemberPicker";
import { Managed, NotVerifiedNote } from "@/components/institutions/manage";
import { Avatar } from "@/components/profile/Avatar";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Input, Segmented, Tag, useToast } from "@/components/ui";
import { Failed, Loading } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import {
  AMBASSADOR_STATUS,
  ambassadorApplications,
  approveAmbassador,
  endAmbassador,
  endorseAmbassador,
  pickAmbassador,
  POSITION_LABEL,
  POSITIONS,
  setAmbassadorTerm,
  type AmbassadorApplication,
  type AmbassadorPosition,
  type AmbassadorStatus,
} from "@/lib/api/colleges";
import type { Institution } from "@/lib/api/institutions";
import { istToday } from "@/lib/events";
import { addDays } from "@/lib/turf";
import { ago, exact } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

const FILTERS = [
  { value: "applied", label: "Waiting" },
  { value: "approved", label: "Ambassadors" },
  { value: "rejected", label: "Turned down" },
  { value: "removed", label: "Removed" },
] as const satisfies readonly { value: AmbassadorStatus; label: string }[];
type Filter = (typeof FILTERS)[number]["value"];

const lastDay = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** The last day of a term: from tomorrow, a year ahead unless they choose another, at most three years. */
function TermForm({ confirm, busy, from, onSubmit, onCancel }: { confirm: string; busy: boolean; from?: string; onSubmit: (until: string) => void; onCancel: () => void }) {
  const [today] = useState(() => istToday(Date.now()));
  const [until, setUntil] = useState(from ?? addDays(today, 365));
  return (
    <form
      className={vendor.form}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(until);
      }}
    >
      <Input label="Last day of the term" type="date" required min={addDays(today, 1)} max={addDays(today, 3 * 365)} value={until} onChange={(e) => setUntil(e.target.value)} />
      <div className={vendor.actions}>
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={busy} disabled={!until}>
          {confirm}
        </Button>
      </div>
    </form>
  );
}

/** Makes a linked student an ambassador without an application, or with `from` hands that ambassador's position to them. */
function PickForm({ institution, from, onDone, onCancel }: { institution: Institution; from?: AmbassadorApplication; onDone: () => void; onCancel: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [picked, setPicked] = useState<Picked[]>([]);
  const [position, setPosition] = useState<AmbassadorPosition>(from?.position ?? "campus_lead");
  const [busy, setBusy] = useState(false);
  const student = picked[0];

  const add = async (until: string) => {
    if (!student) return toast("Choose a student first.", "danger");
    if (student.id === from?.user.id) return toast("They already hold it. Change their term instead.", "danger");
    setBusy(true);
    try {
      await pickAmbassador(institution.id, { userId: student.id, position, until, ...(from ? { replaces: from.id } : {}) });
      toast(from ? `${student.name} takes over from ${from.user.name}. Both were told.` : `${student.name} is an ambassador now, and was told.`, "success");
      onDone();
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={vendor.card}>
      <h2 className={vendor.rowTitle}>{from ? `Hand over ${POSITION_LABEL[from.position].toLowerCase()}` : "Pick an ambassador"}</h2>
      {from && <p className={vendor.faint}>{`${from.user.name}’s term ends now and the student you choose takes over right away.`}</p>}
      <StudentPicker institutionId={institution.id} status="active" except={from?.user.id} picked={picked} max={1} onChange={setPicked} />
      {!from && (
        <div className={vendor.field}>
          <label className={vendor.label} htmlFor="position">
            Position
          </label>
          <select id="position" className={vendor.select} value={position} onChange={(e) => setPosition(e.target.value as AmbassadorPosition)}>
            {POSITIONS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <TermForm confirm={from ? "Hand over" : "Make ambassador"} busy={busy} onSubmit={(until) => void add(until)} onCancel={onCancel} />
    </section>
  );
}

function Application({ institution, application: a, onChange, onHandedOver }: { institution: Institution; application: AmbassadorApplication; onChange: (a: AmbassadorApplication) => void; onHandedOver: () => void }) {
  const me = useMe();
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<"approve" | "reject" | "remove" | "term" | "handover" | null>(null);
  const verified = institution.status === "verified";
  const backed = a.endorsements.some((e) => e.user.id === me?.id);
  const status = AMBASSADOR_STATUS[a.status];

  const endorse = async () => {
    setBusy(true);
    try {
      onChange(await endorseAmbassador(institution.id, a.id));
      toast(`You back ${a.user.name}.`, "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const decide = async (save: () => Promise<AmbassadorApplication>, done: string) => {
    setBusy(true);
    try {
      onChange(await save());
      setAsking(null);
      toast(done, "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={vendor.card}>
      <div className={vendor.row}>
        <Avatar name={a.user.name} url={a.user.avatarUrl} size={44} />
        <span className={vendor.rowText}>
          <Link href={`/u/${a.user.username ?? a.user.id}`} className={vendor.rowTitle}>
            {a.user.name}
          </Link>
          <span className={vendor.muted} title={exact(a.createdAt)}>
            {`${POSITION_LABEL[a.position]} · ${a.pitch ? "applied" : "picked"} ${ago(a.createdAt)}`}
          </span>
        </span>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>
      {a.pitch && <p className={styles.about}>{a.pitch}</p>}
      {a.status === "approved" && <p className={vendor.faint}>{a.termEndsAt ? `Term ends ${lastDay(a.termEndsAt)}` : "No end date yet"}</p>}
      {a.endorsements.length > 0 && <p className={vendor.faint}>{`Backed by ${a.endorsements.map((e) => e.user.name).join(", ")}`}</p>}
      {a.reason && <p className={vendor.faint}>{`Reason: ${a.reason}`}</p>}
      {asking === "approve" && (
        <TermForm
          confirm="Approve"
          busy={busy}
          onCancel={() => setAsking(null)}
          onSubmit={(until) => void decide(() => approveAmbassador(institution.id, a.id, until), `${a.user.name} is an ambassador now, and was told.`)}
        />
      )}
      {asking === "term" && (
        <TermForm
          confirm="Save"
          busy={busy}
          from={a.termEndsAt ? istToday(Date.parse(a.termEndsAt)) : undefined}
          onCancel={() => setAsking(null)}
          onSubmit={(until) => void decide(() => setAmbassadorTerm(institution.id, a.id, until), "Term changed.")}
        />
      )}
      {asking === "handover" && <PickForm institution={institution} from={a} onCancel={() => setAsking(null)} onDone={onHandedOver} />}
      {(asking === "reject" || asking === "remove") && (
        <ReasonForm
          prompt={asking === "reject" ? "Why are you turning them down? They will see this." : "Why are you removing them? They will see this."}
          placeholder={asking === "reject" ? "For example: we already have a campus lead." : "For example: they haven't posted in months."}
          confirm={asking === "reject" ? "Turn down" : "Remove"}
          busy={busy}
          onCancel={() => setAsking(null)}
          onSubmit={(reason) =>
            void decide(
              () => endAmbassador(institution.id, a.id, asking, reason),
              asking === "reject" ? "Turned down. They were told why." : `${a.user.name} is no longer an ambassador, and was told why.`,
            )
          }
        />
      )}
      {a.status === "applied" && !asking && (
        <div className={vendor.actions}>
          {backed ? (
            <span className={vendor.muted}>You back this application.</span>
          ) : (
            <Button variant="ghost" loading={busy} disabled={!verified} onClick={() => void endorse()}>
              Back them
            </Button>
          )}
          <Button variant="secondary" disabled={!verified || busy} onClick={() => setAsking("reject")}>
            Turn down
          </Button>
          <Button disabled={!verified || busy} onClick={() => setAsking("approve")}>
            Approve
          </Button>
        </div>
      )}
      {a.status === "approved" && !asking && (
        <div className={vendor.actions}>
          <Button variant="secondary" disabled={!verified} onClick={() => setAsking("term")}>
            Change term
          </Button>
          <Button variant="secondary" disabled={!verified} onClick={() => setAsking("handover")}>
            Hand over
          </Button>
          <Button variant="danger" disabled={!verified} onClick={() => setAsking("remove")}>
            Remove
          </Button>
        </div>
      )}
    </li>
  );
}

function Applications({ institution, filter }: { institution: Institution; filter: Filter }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => ambassadorApplications(institution.id, filter, cursor), [institution.id, filter]);
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={2} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) {
    return <p className={vendor.muted}>{filter === "applied" ? "No one is waiting. Students who apply show up here, and you hear about each one." : "None here."}</p>;
  }
  return (
    <>
      <ul className={styles.list}>
        {items.map((a) => (
          <Application key={a.id} institution={institution} application={a} onHandedOver={reload} onChange={(next) => setItems((list) => list.map((x) => (x.id === next.id ? next : x)))} />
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

function Ambassadors({ institution }: { institution: Institution }) {
  const [filter, setFilter] = useState<Filter>("applied");
  const [picking, setPicking] = useState(false);
  const [added, setAdded] = useState(0);
  return (
    <>
      {picking ? (
        <PickForm
          institution={institution}
          onCancel={() => setPicking(false)}
          onDone={() => {
            setPicking(false);
            setFilter("approved");
            setAdded((n) => n + 1);
          }}
        />
      ) : (
        institution.status === "verified" && (
          <div>
            <Button variant="secondary" onClick={() => setPicking(true)}>
              Pick an ambassador
            </Button>
          </div>
        )
      )}
      <Segmented label="Show" options={FILTERS} value={filter} onChange={setFilter} />
      <Applications key={`${filter}:${added}`} institution={institution} filter={filter} />
    </>
  );
}

/** The college's campus ambassadors: approve or turn down applications, pick students yourself, and set how long each serves. */
export function AmbassadorsScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <h1 className={vendor.title}>Campus ambassadors</h1>
          <NotVerifiedNote institution={i} />
          <p className={vendor.faint}>
            Linked students apply for one position each: campus lead, community lead, content creator, business lead or event lead. You
            approve or turn them down, or pick a student yourself, and set the last day of their term. Event leads and content creators can post in the college community and run
            its events.
          </p>
          <Ambassadors institution={i} />
        </>
      )}
    </Managed>
  );
}
