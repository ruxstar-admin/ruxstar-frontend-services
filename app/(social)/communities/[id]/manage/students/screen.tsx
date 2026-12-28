"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Managed } from "@/components/institutions/manage";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Input, Segmented, Tag, useToast } from "@/components/ui";
import { Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import {
  institutionStudents,
  markGraduated,
  removeStudent,
  setCourseEnd,
  STUDENT_QUERY_MAX,
  studentAccess,
  type Institution,
  type StudentLink,
  type StudentStatusFilter,
} from "@/lib/api/institutions";
import { plural, REASON_MAX, studentDetails } from "@/lib/institutions";
import { dateText } from "@/lib/passport";
import { ago, exact, istDate } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";
import records from "@/components/records/records.module.css";

const REASON_MIN = 5;
const FILTERS = [
  { value: "active", label: "Students" },
  { value: "ended", label: "Alumni and former" },
  { value: "all", label: "All" },
] as const;

/** Only what the student agreed to, read fresh each time it's opened. */
function Shared({ institution, userId }: { institution: Institution; userId: string }) {
  const { data, error, reload } = useLoad(() => studentAccess(institution.id, userId), userId);
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading rows={1} />;
  const { profile, academicRecordsCount, achievementsCount, reviewsCount } = data.consentedData;
  const facts = [
    ["Roll number", profile?.rollNo],
    ["Course", profile?.course],
    ["Batch", profile?.batch],
    ["Year", profile?.year],
    ["Started", profile?.enrollmentStart && dateText(profile.enrollmentStart)],
    ["Course ends", profile?.enrollmentEnd && dateText(profile.enrollmentEnd)],
    ["Certificates and marksheets you issued", academicRecordsCount],
    ["Achievements you issued", achievementsCount],
    ["Reviews you wrote", reviewsCount],
  ].filter(([, value]) => value !== null && value !== undefined && value !== "");
  return (
    <>
      <dl className={records.facts}>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className={vendor.faint}>
        {`They agreed to share only this${data.link.consentExpiresAt ? `, until ${dateText(istDate(data.link.consentExpiresAt))}` : ""}. The rest of their Passport stays private.`}
      </p>
    </>
  );
}

type Doing = "shared" | "end" | "graduate" | "remove";

function Student({ institution, link, onChanged, onGone }: { institution: Institution; link: StudentLink; onChanged: (next: StudentLink) => void; onGone: (message: string) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [doing, setDoing] = useState<Doing | null>(null);
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const key = useRef(newIdempotencyKey());
  const { name, username, id: userId } = link.user;
  const active = link.status === "active";
  const since = link.startAt ?? link.requestedAt;
  const ends = link.courseEndAt ? istDate(link.courseEndAt) : null;
  const earliest = ends ? istDate(link.courseEndAt!, 1) : istDate();
  const badDate = date !== "" && date < earliest;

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
  const cancel = (
    <Button variant="ghost" disabled={busy} onClick={() => setDoing(null)}>
      Cancel
    </Button>
  );

  return (
    <li className={vendor.card}>
      <div className={vendor.row}>
        <Avatar name={name} url={link.user.avatarUrl} size={44} />
        <span className={vendor.rowText}>
          <Link href={`/u/${username ?? userId}`} className={vendor.rowTitle}>
            {name}
          </Link>
          <span className={vendor.muted} title={exact(since)}>
            {[
              studentDetails(link),
              active ? `linked ${ago(since)}` : link.endAt && `${dateText(istDate(since))} – ${dateText(istDate(link.endAt))}`,
              active && ends && `course ends ${dateText(ends)}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
      </div>
      <div className={vendor.chips}>
        {active ? <Tag tone="success">Student</Tag> : <Tag>{link.departureKind === "alumni" ? "Alumni" : "Former student"}</Tag>}
        {active && !link.accessActive && <Tag tone="warning">Not sharing details</Tag>}
      </div>
      {!active && <p className={vendor.faint}>You can&apos;t see their details any more. You can still correct or revoke records you issued.</p>}

      {doing === "shared" && <Shared institution={institution} userId={userId} />}
      {doing === "end" && (
        <div className={vendor.form}>
          <Input
            label={ends ? "New course end date" : "Course ends on"}
            type="date"
            min={earliest}
            value={date}
            error={badDate ? (ends ? "Later than the date it has." : "Today or later.") : undefined}
            hint="Their link, your access and the revenue share end after this day."
            onChange={(e) => setDate(e.target.value)}
          />
          <TextArea label="Why? (they see it)" value={reason} max={REASON_MAX} placeholder="For example: one more semester." onChange={setReason} />
          <div className={vendor.actions}>
            <Button
              loading={busy}
              disabled={!date || badDate || reason.trim().length < REASON_MIN}
              onClick={() =>
                void run(async (k) => {
                  onChanged(await setCourseEnd(institution.id, userId, { courseEndDate: date, reason: reason.trim() }, k));
                  setDoing(null);
                  toast(`Saved. ${name} was told.`, "success");
                })
              }
            >
              Save the date
            </Button>
            {cancel}
          </div>
        </div>
      )}
      {doing === "graduate" && (
        <div className={vendor.form}>
          <p className={vendor.muted}>{`Mark ${name} as graduated? They become alumni now: your access to their details and the share on new purchases end at once. Records you issued stay in their Passport.`}</p>
          <div className={vendor.actions}>
            <Button
              loading={busy}
              onClick={() =>
                void run(async (k) => {
                  await markGraduated(institution.id, userId, k);
                  onGone(`${name} is alumni now.`);
                })
              }
            >
              Mark graduated
            </Button>
            {cancel}
          </div>
        </div>
      )}
      {doing === "remove" && (
        <div className={vendor.form}>
          <p className={vendor.muted}>{`Remove ${name}? They stop being linked to ${institution.name} and leave its clubs. Their purchases from now on earn no share.`}</p>
          <div className={vendor.actions}>
            <Button
              variant="danger"
              loading={busy}
              onClick={() =>
                void run(async (k) => {
                  await removeStudent(institution.id, userId, k);
                  onGone(`${name} is no longer linked.`);
                })
              }
            >
              Remove
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setDoing(null)}>
              Keep them
            </Button>
          </div>
        </div>
      )}
      {active && (doing === null || doing === "shared") && (
        <div className={vendor.actions}>
          {link.accessActive && (
            <Button variant="secondary" aria-expanded={doing === "shared"} onClick={() => setDoing(doing === "shared" ? null : "shared")}>
              {doing === "shared" ? "Hide details" : "Details"}
            </Button>
          )}
          <Button variant="ghost" onClick={() => setDoing("end")}>
            {ends ? "Extend course" : "Set course end"}
          </Button>
          <Button variant="ghost" onClick={() => setDoing("graduate")}>
            Graduated
          </Button>
          <Button variant="ghost" onClick={() => setDoing("remove")}>
            Remove
          </Button>
        </div>
      )}
    </li>
  );
}

function Students({ institution, q, status, onLeft }: { institution: Institution; q: string; status: StudentStatusFilter; onLeft: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => institutionStudents(institution.id, cursor, { q: q || undefined, status }), [institution.id, q, status]);
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={3} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) {
    return (
      <p className={vendor.muted}>
        {q ? "No one matches." : status === "ended" ? "No one has left yet." : "No linked students yet. Students ask to join from the institution's page."}
      </p>
    );
  }
  return (
    <>
      <ul className={styles.list}>
        {items.map((link) => (
          <Student
            key={link.id}
            institution={institution}
            link={link}
            onChanged={(next) => setItems((list) => list.map((x) => (x.id === next.id ? next : x)))}
            onGone={(message) => {
              toast(message, "success");
              setItems((list) => list.filter((x) => x.id !== link.id));
              onLeft();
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

function StudentList({ institution, reload }: { institution: Institution; reload: () => void }) {
  const [status, setStatus] = useState<StudentStatusFilter>("active");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <>
      <div className={vendor.head}>
        <h1 className={vendor.title}>Students</h1>
        <span className={vendor.muted}>{plural(institution.studentCount, "linked student")}</span>
      </div>
      <Segmented label="Show" options={FILTERS} value={status} onChange={setStatus} />
      <Input label="Find a student" type="search" value={text} maxLength={STUDENT_QUERY_MAX} placeholder="Name, username or roll number" onChange={(e) => setText(e.target.value)} />
      <Students key={`${status}:${q}`} institution={institution} q={q} status={status} onLeft={reload} />
    </>
  );
}

/** The institution's students and alumni: what each shares, their course end, graduating and removing them. */
export function StudentsScreen({ id }: { id: string }) {
  return <Managed id={id}>{(i, reload) => <StudentList institution={i} reload={reload} />}</Managed>;
}
