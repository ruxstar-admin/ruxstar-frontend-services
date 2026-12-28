"use client";

import { InstitutionRow } from "@/components/institutions/InstitutionRow";
import { Empty } from "@/components/social/PostList";
import { Button, ButtonLink, Icon, Skeleton, Tag } from "@/components/ui";
import { Back } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { myInstitutions } from "@/lib/api/institutions";
import { cardLine, manageHref, REP_LABEL, studentDetails } from "@/lib/institutions";
import { ago } from "@/lib/time";
import social from "@/components/social/social.module.css";

/** Your institution as a student, the ones you asked to join or were turned down by, and the ones you represent or asked to. */
export function MyInstitutionsScreen() {
  const { data, error, reload } = useLoad(myInstitutions);

  return (
    <div className={social.column}>
      <Back href="/communities">Communities</Back>
      <div className={social.headRow}>
        <h1 className={social.title}>Your institutions</h1>
        <ButtonLink href="/communities/new/college" variant="secondary" icon={<Icon name="plus" size={18} />}>
          Register one
        </ButtonLink>
      </div>

      {error && !data ? (
        <div className={social.failed} role="alert">
          <p>{formError(error).message}</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <div aria-busy>
          <Skeleton height={68} radius={14} />
          <Skeleton height={68} radius={14} />
        </div>
      ) : !data.student && !data.requests.length && !data.turnedDown.length && !data.representing.length ? (
        <Empty title="No institutions yet">
          <p>Find your college, school or coaching institute and ask to join it. Its representatives approve students.</p>
        </Empty>
      ) : (
        <>
          <section className={social.section}>
            <h2 className={social.subtitle}>Where you study</h2>
            {data.student ? (
              <ul className={social.rows}>
                <InstitutionRow
                  institution={data.student.institution}
                  sub={[cardLine(data.student.institution), studentDetails(data.student), `since ${ago(data.student.since)}`].filter(Boolean).join(" · ")}
                  tag={<Tag tone="success">Student</Tag>}
                />
              </ul>
            ) : (
              <p className={social.subtitle}>You aren&apos;t linked to an institution. Find yours and ask to join.</p>
            )}
            <div>
              <ButtonLink href="/passport/institutions" variant="secondary">
                Manage access and requests
              </ButtonLink>
            </div>
          </section>

          {data.requests.length > 0 && (
            <section className={social.section}>
              <h2 className={social.subtitle}>Waiting for an answer</h2>
              <ul className={social.rows}>
                {data.requests.map((r) => (
                  <InstitutionRow key={r.id} institution={r.institution} sub={`${cardLine(r.institution)} · asked ${ago(r.requestedAt)}`} tag={<Tag tone="warning">Asked</Tag>} />
                ))}
              </ul>
            </section>
          )}

          {data.turnedDown.length > 0 && (
            <section className={social.section}>
              <h2 className={social.subtitle}>Turned down</h2>
              <ul className={social.rows}>
                {data.turnedDown.map((r) => (
                  <InstitutionRow
                    key={r.id}
                    institution={r.institution}
                    sub={r.reason ? `${ago(r.decidedAt)}: ${r.reason}` : `${cardLine(r.institution)} · ${ago(r.decidedAt)}`}
                    tag={<Tag tone="danger">Turned down</Tag>}
                  />
                ))}
              </ul>
              <p className={social.subtitle}>You can ask again from the institution&apos;s page.</p>
            </section>
          )}

          {data.representing.length > 0 && (
            <section className={social.section}>
              <h2 className={social.subtitle}>You represent</h2>
              <ul className={social.rows}>
                {data.representing.map((r) => (
                  <InstitutionRow
                    key={r.institution.id}
                    institution={r.institution}
                    href={r.status === "verified" && r.institution.status === "verified" ? manageHref(r.institution) : undefined}
                    tag={<Tag tone={REP_LABEL[r.status].tone}>{r.status === "verified" ? "Representative" : REP_LABEL[r.status].label}</Tag>}
                  />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
