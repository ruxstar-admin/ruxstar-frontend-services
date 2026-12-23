"use client";

import { useEffect } from "react";
import { InstitutionRow } from "@/components/institutions/InstitutionRow";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { useLoad } from "@/components/vendor/use-load";
import { Button, ButtonLink, Icon, Skeleton, Tag } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { myCommunities } from "@/lib/api/communities";
import { myInstitutions } from "@/lib/api/institutions";
import { cardLine, STATUS_LABEL } from "@/lib/institutions";
import { CommunityRow } from "./CommunityRow";
import social from "@/components/social/social.module.css";
import styles from "./communities.module.css";

/** Colleges you registered that Ruxstar hasn't made a community of yet, and ones you asked to join. Hidden when there are none. */
function Waiting() {
  const { data } = useLoad(() => myInstitutions());
  if (!data) return null;
  const registered = data.representing.filter((r) => !r.institution.communityId);
  if (!registered.length && !data.requests.length) return null;
  return (
    <section aria-label="Waiting">
      <h2 className={social.section}>Waiting</h2>
      <ul className={social.rows}>
        {registered.map((r) => (
          <InstitutionRow
            key={r.institution.id}
            institution={r.institution}
            sub={`${cardLine(r.institution)} · ${r.institution.status === "rejected" ? "Ruxstar didn’t verify it" : "Ruxstar is checking it"}`}
            tag={<Tag tone={STATUS_LABEL[r.institution.status].tone}>{STATUS_LABEL[r.institution.status].label}</Tag>}
          />
        ))}
        {data.requests.map((r) => (
          <InstitutionRow
            key={r.id}
            institution={r.institution}
            sub={`${cardLine(r.institution)} · Its representatives haven’t answered yet`}
            tag={<Tag tone="warning">Asked to join</Tag>}
          />
        ))}
      </ul>
    </section>
  );
}

/** The Communities box on Messages: the ones you are in, what you are waiting on, and ways to find or start one. */
export function MyCommunities() {
  const onSignedOut = useOnSignedOut();
  const pages = usePages((cursor) => myCommunities(cursor));
  const { items, loading, loadingMore, hasMore, error, more, reload } = pages;
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  return (
    <>
      <div className={styles.actions}>
        <ButtonLink href="/communities" variant="secondary" icon={<Icon name="search" size={18} />}>
          Find communities
        </ButtonLink>
        <ButtonLink href="/communities/new" variant="secondary" icon={<Icon name="plus" size={18} />}>
          New community
        </ButtonLink>
      </div>

      <Waiting />

      {loading ? (
        <div aria-busy>
          <Skeleton height={68} radius={14} />
          <Skeleton height={68} radius={14} />
        </div>
      ) : error && items.length === 0 ? (
        <div className={social.failed} role="alert">
          <p>{formError(error).message}</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <Empty title="No communities yet">
          <p>Join one to read its posts here, or start your own. Colleges and their clubs are communities too.</p>
        </Empty>
      ) : (
        <ul className={social.rows}>
          {items.map((c) => (
            <CommunityRow key={c.id} community={c} />
          ))}
          {hasMore && <li ref={sentinel} className={social.sentinel} aria-hidden />}
          {loadingMore && <Skeleton height={68} radius={14} />}
        </ul>
      )}
    </>
  );
}
