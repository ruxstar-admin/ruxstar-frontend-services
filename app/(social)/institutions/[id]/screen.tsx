"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CommunityRow } from "@/components/communities/CommunityRow";
import { InstitutionMark } from "@/components/institutions/InstitutionRow";
import { Empty } from "@/components/social/PostList";
import { useMe, useOnSignedOut, useSignInFirst } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Icon, Input, Skeleton, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { getInstitution, institutionClubs, joinInstitution, leaveInstitution, type Institution } from "@/lib/api/institutions";
import { COURSE_MAX, manageHref, plural, REP_LABEL, ROLL_MAX, STATUS_LABEL, TYPE_LABEL } from "@/lib/institutions";
import menu from "@/components/social/PostCard.module.css";
import social from "@/components/social/social.module.css";
import { ago, exact } from "@/lib/time";
import styles from "@/components/institutions/institutions.module.css";

/** Roll number, course and year: all optional, for its representatives to tell who is asking. */
function JoinForm({ institution, onJoined, onCancel }: { institution: Institution; onJoined: () => void; onCancel: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [rollNo, setRollNo] = useState("");
  const [course, setCourse] = useState("");
  const [year, setYear] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());
  const yearNumber = year ? Number(year) : undefined;
  const yearBad = yearNumber !== undefined && !(Number.isInteger(yearNumber) && yearNumber >= 1 && yearNumber <= 10);

  const send = async () => {
    if (yearBad) return;
    setBusy(true);
    try {
      await joinInstitution(
        institution.id,
        { ...(rollNo.trim() ? { rollNo: rollNo.trim() } : {}), ...(course.trim() ? { course: course.trim() } : {}), ...(yearNumber ? { year: yearNumber } : {}) },
        key.current,
      );
      key.current = newIdempotencyKey();
      toast(`Asked. ${institution.name}'s representatives will answer.`, "success");
      onJoined();
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className={styles.panel}
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <p>{`Ask ${institution.name} to link you as its student. These help its representatives know who you are.`}</p>
      <div className={styles.split}>
        <Input label="Roll number (optional)" value={rollNo} maxLength={ROLL_MAX} autoComplete="off" onChange={(e) => setRollNo(e.target.value)} />
        <Input label="Course (optional)" value={course} maxLength={COURSE_MAX} placeholder="B.Tech CSE, Class 10" onChange={(e) => setCourse(e.target.value)} />
        <Input
          label="Year (optional)"
          value={year}
          inputMode="numeric"
          maxLength={2}
          error={yearBad ? "1 to 10." : undefined}
          onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))}
        />
      </div>
      <p className={styles.line}>You can be linked to one institution at a time. Being approved here ends your link to any other.</p>
      <div className={menu.confirmActions}>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          Ask to join
        </Button>
      </div>
    </form>
  );
}

function Clubs({ institution }: { institution: Institution }) {
  const load = useCallback((cursor?: string) => institutionClubs(institution.id, cursor), [institution.id]);
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages(load);
  const sentinel = useNearEnd(more, hasMore && !error);
  const rep = institution.me.representative === "verified";

  return (
    <section className={social.section}>
      <div className={social.sectionRow}>
        <h2 className={social.subtitle}>Clubs</h2>
        {rep && institution.status === "verified" && (
          <ButtonLink href={manageHref(institution, "clubs")} variant="ghost" icon={<Icon name="plus" size={18} />}>
            Start a club
          </ButtonLink>
        )}
      </div>
      {loading ? (
        <Skeleton height={68} radius={14} />
      ) : error && items.length === 0 ? (
        <div className={social.failed} role="alert">
          <p>{formError(error).message}</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <Empty title="No clubs yet">
          <p>{rep ? "Start one for its students." : "Its representatives start clubs for its students."}</p>
        </Empty>
      ) : (
        <>
          <ul className={social.rows}>
            {items.map((c) => (
              <CommunityRow key={c.id} community={c} />
            ))}
            {hasMore && <li ref={sentinel} className={social.sentinel} aria-hidden />}
            {loadingMore && <Skeleton height={68} radius={14} />}
          </ul>
          {institution.me.student !== "active" && !rep && <p className={styles.line}>Only its linked students and representatives can join its clubs.</p>}
        </>
      )}
    </section>
  );
}

/** What your place in the institution means, when it needs saying. */
function Standing({ institution: i }: { institution: Institution }) {
  const rep = i.me.representative;
  if (i.status === "pending") {
    return <p className={styles.panel}>Ruxstar is checking this institution. Only its representatives can see this page until then.</p>;
  }
  if (i.status === "rejected") {
    return (
      <div className={styles.panel}>
        <p>{`Ruxstar didn't verify it${i.reason ? `: ${i.reason}` : "."}`}</p>
        <div>
          <ButtonLink href={manageHref(i, "edit")} variant="secondary" icon={<Icon name="edit" size={18} />}>
            Change and send again
          </ButtonLink>
        </div>
      </div>
    );
  }
  if (i.status === "suspended") {
    return <p className={styles.panel}>{`Ruxstar put this institution on hold${i.reason ? `: ${i.reason}` : "."} It takes no students for now.`}</p>;
  }
  if (rep === "pending" || rep === "rejected" || rep === "revoked") {
    return (
      <div className={styles.panel}>
        <p>
          {rep === "pending"
            ? "Ruxstar is checking you as its representative."
            : rep === "rejected"
              ? "Ruxstar didn't verify you as its representative. Send your proof again."
              : "Ruxstar took away your access as its representative."}
        </p>
        <div>
          <ButtonLink href={manageHref(i, "proof")} variant="secondary">
            {rep === "pending" ? "Change your proof" : rep === "rejected" ? "See why and send again" : "See why"}
          </ButtonLink>
        </div>
      </div>
    );
  }
  const turnedDown = i.me.studentRejection;
  if (turnedDown && i.me.student === null) {
    return (
      <p className={styles.panel} title={exact(turnedDown.at)}>
        {`Its representatives turned down your request ${ago(turnedDown.at)}${turnedDown.reason ? `: ${turnedDown.reason}` : "."} You can ask again.`}
      </p>
    );
  }
  return null;
}

/** An institution: what it is, its clubs, asking to join and leaving, and the way in for its representatives. */
export function InstitutionScreen({ id, initial }: { id: string; initial: Institution | null }) {
  const me = useMe();
  const toast = useToast();
  const signInFirst = useSignInFirst();
  const onSignedOut = useOnSignedOut();
  const [institution, setInstitution] = useState<Institution | null>(initial);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const leaveKey = useRef(newIdempotencyKey());

  // The server page is signed out; your place in it, and a page only its representatives see, come from a signed-in read.
  const refresh = useCallback(() => {
    getInstitution(id).then(
      (i) => setInstitution(i),
      (err) => !onSignedOut(err) && setLoadError(err),
    );
  }, [id, onSignedOut]);
  useEffect(() => {
    if (me === undefined || (me === null && initial)) return;
    let live = true;
    getInstitution(id).then(
      (i) => live && setInstitution(i),
      (err) => live && setLoadError(err),
    );
    return () => {
      live = false;
    };
  }, [id, me, initial]);

  // Once Ruxstar verifies it, it is a college community; on-hold ones only show up after the signed-in read.
  const router = useRouter();
  const communityId = institution?.communityId;
  useEffect(() => {
    if (communityId) router.replace(`/communities/${communityId}`);
  }, [communityId, router]);

  const leave = async () => {
    if (!institution) return;
    setBusy(true);
    try {
      await leaveInstitution(id, leaveKey.current);
      leaveKey.current = newIdempotencyKey();
      setLeaving(false);
      toast(institution.me.student === "active" ? `You left ${institution.name}.` : "Request taken back.");
      refresh();
    } catch (err) {
      if (!keepIdempotencyKey(err)) leaveKey.current = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  if (!institution) {
    return (
      <div className={social.column}>
        <Link href="/communities" className={social.back}>
          <Icon name="arrow-left" size={18} /> Communities
        </Link>
        {loadError ? (
          <Empty title="That institution isn't here">
            <p>{formError(loadError).message}</p>
          </Empty>
        ) : (
          <Skeleton height={320} radius={18} />
        )}
      </div>
    );
  }

  const i = institution;
  const status = STATUS_LABEL[i.status];
  const rep = i.me.representative;
  const student = i.me.student;
  const open = i.status === "verified";

  return (
    <div className={social.column}>
      <Link href="/communities" className={social.back}>
        <Icon name="arrow-left" size={18} /> Communities
      </Link>

      {i.cover && <img src={i.cover.url} alt="" width={i.cover.width} height={i.cover.height} className={styles.cover} />}
      <header className={styles.head}>
        <InstitutionMark name={i.name} logo={i.logo} large />
        <h1 className={social.title}>{i.name}</h1>
        <span className={styles.line}>{`${TYPE_LABEL[i.type]} · ${i.city}`}</span>
        <span className={styles.line}>{`${plural(i.studentCount, "student")} · ${plural(i.clubCount, "club")}`}</span>
        <div className={social.tools}>
          {i.status !== "verified" && <Tag tone={status.tone}>{status.label}</Tag>}
          {rep === "verified" && <Tag tone="solid">Representative</Tag>}
          {rep && rep !== "verified" && <Tag tone={REP_LABEL[rep].tone}>{`You: ${REP_LABEL[rep].label.toLowerCase()}`}</Tag>}
          {student === "active" && <Tag tone="success">Your institution</Tag>}
          {student === "requested" && <Tag tone="warning">You asked to join</Tag>}
        </div>
        {i.about && <p className={styles.about}>{i.about}</p>}
        <div className={styles.actions}>
          {open && student === null && !joining && (
            <Button
              onClick={() => (me === null ? signInFirst() : setJoining(true))}
              disabled={me === undefined}
              icon={<Icon name="plus" size={18} />}
            >
              Ask to join
            </Button>
          )}
          {student !== null && !leaving && (
            <Button variant="secondary" onClick={() => setLeaving(true)}>
              {student === "active" ? "Leave" : "Take back request"}
            </Button>
          )}
          {rep === "verified" && (
            <ButtonLink href={manageHref(i)} variant="secondary" icon={<Icon name="grid" size={18} />}>
              Manage
            </ButtonLink>
          )}
        </div>
      </header>

      <Standing institution={i} />

      {joining && (
        <JoinForm
          institution={i}
          onCancel={() => setJoining(false)}
          onJoined={() => {
            setJoining(false);
            refresh();
          }}
        />
      )}

      {leaving && (
        <div className={styles.panel}>
          <div className={menu.confirm}>
            <p>
              {student === "active"
                ? `Leave ${i.name}? You leave its clubs too. You can ask to join again later.`
                : `Take back your request to join ${i.name}?`}
            </p>
            <div className={menu.confirmActions}>
              <Button variant="ghost" onClick={() => setLeaving(false)} disabled={busy}>
                Cancel
              </Button>
              <Button variant="danger" loading={busy} onClick={() => void leave()}>
                {student === "active" ? "Leave" : "Take it back"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <dl className={styles.facts}>
        <div>
          <dt>Address</dt>
          <dd>{i.address}</dd>
        </div>
        {i.website && (
          <div>
            <dt>Website</dt>
            <dd>
              <a href={i.website} target="_blank" rel="noopener noreferrer nofollow">
                {i.website.replace(/^https?:\/\//, "")}
              </a>
            </dd>
          </div>
        )}
        {i.registrationNo && (
          <div>
            <dt>Registration</dt>
            <dd>{i.registrationNo}</dd>
          </div>
        )}
      </dl>

      {open && <Clubs institution={i} />}
    </div>
  );
}
