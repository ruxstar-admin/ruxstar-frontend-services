"use client";

import Link from "next/link";
import { useState } from "react";
import { InstitutionMark } from "@/components/institutions/InstitutionRow";
import { consentEnd, ConsentFields, consentProblems, JoinForm } from "@/components/institutions/JoinForm";
import { PassportDialog } from "@/components/passport/views";
import { Empty } from "@/components/social/PostList";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { Button, ButtonLink, Icon, Tag, useToast } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { newIdempotencyKey } from "@/lib/api/client";
import { leaveInstitution, resendRequest } from "@/lib/api/institutions";
import { exitCollege, myColleges, setCollegeConsent, withdrawCollegeAccess, type CollegeLink } from "@/lib/api/passport";
import { cardLine, institutionHref, placeWord, scopeText, studentDetails } from "@/lib/institutions";
import { dateText } from "@/lib/passport";
import { exact, istDate } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import certificates from "@/components/certificates/certificates.module.css";
import styles from "@/components/institutions/institutions.module.css";
import records from "@/components/records/records.module.css";

const day = (iso: string) => dateText(istDate(iso));

function Name({ link }: { link: CollegeLink }) {
  return (
    <div className={vendor.row}>
      <InstitutionMark name={link.institution.name} logo={link.institution.logo} />
      <span className={vendor.rowText}>
        <Link href={institutionHref(link.institution)} className={vendor.rowTitle}>
          {link.institution.name}
        </Link>
        <span className={vendor.muted}>{studentDetails(link) ?? cardLine(link.institution)}</span>
      </span>
    </div>
  );
}

/** Whether the college sees anything now, and why not. */
function accessText(link: CollegeLink): string {
  if (link.accessActive) return link.consentExpiresAt ? `On, until ${day(link.consentExpiresAt)}` : "On, until you leave or your course ends";
  if (link.consentWithdrawnAt) return `Off since you withdrew it on ${exact(link.consentWithdrawnAt)}`;
  if (link.consentExpiresAt) return `Off since ${day(link.consentExpiresAt)}, the date you set`;
  return "Off";
}

/** Toasts sit under an open dialog, so problems show inside it. */
function useAsk() {
  const onSignedOut = useOnSignedOut();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      if (!onSignedOut(err)) setError(formError(err).message);
      setBusy(false);
    }
  };
  return { busy, error, run };
}

function Exit({ link, onClose, onLeft }: { link: CollegeLink; onClose: () => void; onLeft: (ended: CollegeLink) => void }) {
  const { busy, error, run } = useAsk();
  const [graduated, setGraduated] = useState(false);
  const { name } = link.institution;
  return (
    <PassportDialog title={`Leave ${name}?`} keepOpen onClose={onClose}>
      <p>This happens immediately and doesn&apos;t need its approval:</p>
      <ul className={records.history}>
        <li>
          <p>{`${name} stops seeing your student details.`}</p>
        </li>
        <li>
          <p>Revenue sharing stops: your new purchases earn it nothing.</p>
        </li>
        <li>
          <p>You leave its community and clubs.</p>
        </li>
        <li>
          <p>You keep every certificate and record it issued you.</p>
        </li>
      </ul>
      <label className={records.check}>
        <input type="checkbox" checked={graduated} onChange={(e) => setGraduated(e.target.checked)} />
        <span className={records.checkText}>
          <span>I graduated</span>
          <span className={records.muted}>You show as alumni in your history instead of a former student.</span>
        </span>
      </label>
      {error && (
        <p className={records.error} role="alert">
          {error}
        </p>
      )}
      <div className={vendor.actions}>
        <Button variant="danger" loading={busy} onClick={() => void run(async () => onLeft((await exitCollege(link.institution.id, graduated)).link))}>
          {`I'm out of this ${placeWord(link.institution.type)}`}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </PassportDialog>
  );
}

function Withdraw({ link, onClose, onDone }: { link: CollegeLink; onClose: () => void; onDone: () => void }) {
  const { busy, error, run } = useAsk();
  const { name } = link.institution;
  return (
    <PassportDialog title="Withdraw access?" keepOpen onClose={onClose}>
      <p>{`${name} stops seeing your student details immediately. You stay its student, and records it issued stay in your Passport.`}</p>
      <p className={records.muted}>You can give access again any time from this page.</p>
      {error && (
        <p className={records.error} role="alert">
          {error}
        </p>
      )}
      <div className={vendor.actions}>
        <Button
          variant="danger"
          loading={busy}
          onClick={() =>
            void run(async () => {
              await withdrawCollegeAccess(link.institution.id);
              onDone();
            })
          }
        >
          Withdraw access
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </PassportDialog>
  );
}

/** Gives access again after withdrawing it or its end date, or changes what the college sees now. */
function Consent({ link, onClose, onDone }: { link: CollegeLink; onClose: () => void; onDone: () => void }) {
  const { busy, error, run } = useAsk();
  const { name } = link.institution;
  const [scope, setScope] = useState(link.consentScope);
  // An end date that has passed can't be sent again.
  const [until, setUntil] = useState(link.consentExpiresAt && istDate(link.consentExpiresAt) >= istDate() ? istDate(link.consentExpiresAt) : "");
  const [tried, setTried] = useState(false);
  const problems = consentProblems(scope, until);
  return (
    <PassportDialog title={link.accessActive ? "Change access" : "Give access again"} keepOpen onClose={onClose}>
      <form
        className={vendor.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (problems.scope || problems.until) return;
          void run(async () => {
            await setCollegeConsent(link.institution.id, { consentScope: scope, consentExpiresAt: consentEnd(until) });
            onDone();
          });
        }}
      >
        <p>{`This starts immediately and doesn't need ${name}'s approval.`}</p>
        <ConsentFields institution={link.institution} scope={scope} onScope={setScope} until={until} onUntil={setUntil} errors={tried ? problems : {}} />
        {error && (
          <p className={records.error} role="alert">
            {error}
          </p>
        )}
        <div className={vendor.actions}>
          <Button type="submit" loading={busy}>
            {link.accessActive ? "Save" : "Give access"}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </PassportDialog>
  );
}

function Current({ link, onChanged }: { link: CollegeLink; onChanged: () => void }) {
  const toast = useToast();
  const [asking, setAsking] = useState<"exit" | "withdraw" | "consent" | null>(null);
  const word = placeWord(link.institution.type);
  const close = () => setAsking(null);
  return (
    <div className={vendor.card}>
      <Name link={link} />
      <dl className={records.facts}>
        <div>
          <dt>Student since</dt>
          <dd>{day(link.startAt ?? link.requestedAt)}</dd>
        </div>
        <div>
          <dt>Course ends</dt>
          <dd>{link.courseEndAt ? day(link.courseEndAt) : "No date set"}</dd>
        </div>
        <div className={records.wide}>
          <dt>Its access to your details</dt>
          <dd>{accessText(link)}</dd>
        </div>
        {link.accessActive && (
          <div className={records.wide}>
            <dt>It can see</dt>
            <dd>{scopeText(link.consentScope)}</dd>
          </div>
        )}
        <div className={records.wide}>
          <dt>Revenue sharing</dt>
          <dd>{link.revenueEligible ? "It earns a share of what Ruxstar makes on your purchases. You pay nothing extra." : "Off"}</dd>
        </div>
      </dl>
      <div className={vendor.actions}>
        <Button variant={link.accessActive ? "secondary" : "primary"} onClick={() => setAsking("consent")}>
          {link.accessActive ? "Change access" : "Give access again"}
        </Button>
        {link.accessActive && (
          <Button variant="secondary" onClick={() => setAsking("withdraw")}>
            Withdraw access
          </Button>
        )}
        <Button variant="ghost" onClick={() => setAsking("exit")}>
          {`I'm out of this ${word}`}
        </Button>
      </div>
      <p className={vendor.faint}>
        {"Changing to another one? "}
        <Link href="/communities">Find it</Link>
        {` and ask to join. This stays your current ${word} until the new one approves you, then this link ends by itself.`}
      </p>
      {asking === "consent" && (
        <Consent
          link={link}
          onClose={close}
          onDone={() => {
            close();
            toast(`Saved. ${link.institution.name} sees only what you chose.`, "success");
            onChanged();
          }}
        />
      )}
      {asking === "withdraw" && (
        <Withdraw
          link={link}
          onClose={close}
          onDone={() => {
            close();
            toast(`${link.institution.name} can't see your details any more.`, "success");
            onChanged();
          }}
        />
      )}
      {asking === "exit" && (
        <Exit
          link={link}
          onClose={close}
          onLeft={(ended) => {
            close();
            toast(`You left ${link.institution.name}${ended.endAt ? ` on ${exact(ended.endAt)}` : ""}.`, "success");
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function Waiting({ link, onChanged }: { link: CollegeLink; onChanged: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [correcting, setCorrecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const { institution } = link;
  const back = link.status === "correction_requested";

  const takeBack = async () => {
    setBusy(true);
    try {
      await leaveInstitution(institution.id, newIdempotencyKey());
      toast("Request taken back.", "success");
      onChanged();
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
      setBusy(false);
    }
  };

  if (correcting) {
    return (
      <JoinForm
        institution={institution}
        request={link}
        onCancel={() => setCorrecting(false)}
        onSend={async (details) => {
          await resendRequest(institution.id, link.id, details, newIdempotencyKey());
          setCorrecting(false);
          toast(`Sent. ${institution.name}'s representatives will answer.`, "success");
          onChanged();
        }}
      />
    );
  }
  return (
    <div className={vendor.card}>
      <Name link={link} />
      <div>
        <Tag tone="warning">{back ? "Needs a correction" : "Pending"}</Tag>
      </div>
      <p className={vendor.muted}>
        {back
          ? `Its representatives asked you to correct it${link.reason ? `: ${link.reason}` : "."}`
          : `Asked ${exact(link.requestedAt)}. It sees nothing from your Passport until its representatives approve you.`}
      </p>
      <div className={vendor.actions}>
        <Button variant={back ? "primary" : "secondary"} onClick={() => setCorrecting(true)}>
          {back ? "Correct and send again" : "Change details"}
        </Button>
        <Button variant="ghost" loading={busy} onClick={() => void takeBack()}>
          Take back
        </Button>
      </div>
    </div>
  );
}

const ENDED: Record<NonNullable<CollegeLink["endReason"]>, string> = {
  left: "You left",
  removed: "It removed you",
  switched: "You moved to another institution",
  graduated: "You graduated",
  course_ended: "Your course ended",
};

/** The student's current institution and what it may see, requests waiting, and past ones. */
export function CollegesScreen() {
  const me = useMe();
  const { data, error, reload } = useLoad(myColleges, "colleges");
  const back = me ? `/u/${me.username ?? me.id}#passport` : "/feed";

  return (
    <div className={vendor.page}>
      <Back href={back}>Passport</Back>
      <h1 className={vendor.title}>Manage institutions</h1>
      <p className={vendor.muted}>Your college sees only what you agreed to, only while you&apos;re its student. Following a college gives it nothing.</p>
      {error && !data ? (
        <Failed error={error} onRetry={reload} />
      ) : !data ? (
        <Loading rows={2} />
      ) : (
        <>
          <section className={vendor.form} aria-labelledby="current">
            <h2 id="current" className={certificates.sectionTitle}>
              Current college
            </h2>
            {data.current ? (
              <Current key={data.current.id} link={data.current} onChanged={reload} />
            ) : (
              <Empty title="No current college">
                <p>Find your college, school or coaching institute, open it and set it as yours.</p>
                <ButtonLink href="/communities" variant="secondary" icon={<Icon name="search" size={18} />}>
                  Find yours
                </ButtonLink>
              </Empty>
            )}
          </section>
          {data.requests.length > 0 && (
            <section className={vendor.form} aria-labelledby="waiting">
              <h2 id="waiting" className={certificates.sectionTitle}>
                Requests
              </h2>
              {data.requests.map((link) => (
                <Waiting key={link.id} link={link} onChanged={reload} />
              ))}
            </section>
          )}
          {data.history.length > 0 && (
            <section className={vendor.form} aria-labelledby="past">
              <h2 id="past" className={certificates.sectionTitle}>
                History
              </h2>
              <ul className={styles.list}>
                {data.history.map((link) => (
                  <li key={link.id} className={vendor.card}>
                    <Name link={link} />
                    <div>{link.status === "rejected" ? <Tag tone="danger">Turned down</Tag> : <Tag>{link.departureKind === "alumni" ? "Alumni" : "Former student"}</Tag>}</div>
                    <p className={vendor.muted}>
                      {link.status === "rejected"
                        ? (link.reason ?? "Its representatives didn't approve the request.")
                        : `${link.startAt ? `${day(link.startAt)} – ` : ""}${link.endAt ? exact(link.endAt) : ""}${link.endReason ? ` · ${ENDED[link.endReason]}` : ""}. It has no access to your details.`}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
