"use client";

import { CommunityFrame, isCollegeAdmin } from "@/components/communities/CommunityFrame";
import { CommunityRow } from "@/components/communities/CommunityRow";
import { Empty } from "@/components/social/PostList";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Icon, Skeleton } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { communityClubs, type Community } from "@/lib/api/communities";
import social from "@/components/social/social.module.css";
import styles from "@/components/communities/communities.module.css";

function Clubs({ community: c }: { community: Community }) {
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => communityClubs(c.id, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
  const admin = isCollegeAdmin(c);
  const canStart = admin && c.college?.status === "verified";

  return (
    <>
      {canStart && (
        <div>
          <ButtonLink href={`/communities/${c.id}/manage/clubs`} variant="secondary" icon={<Icon name="plus" size={18} />}>
            Start a club
          </ButtonLink>
        </div>
      )}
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
        <Empty title="No clubs yet">
          <p>{admin ? "Start one for its students." : "Its representatives start clubs for its students."}</p>
        </Empty>
      ) : (
        <ul className={social.rows}>
          {items.map((club) => (
            <CommunityRow key={club.id} community={club} />
          ))}
          {hasMore && <li ref={sentinel} className={social.sentinel} aria-hidden />}
          {loadingMore && <Skeleton height={68} radius={14} />}
        </ul>
      )}
      {c.college?.me.student !== "active" && !admin && items.length > 0 && (
        <p className={styles.note}>Only its linked students and representatives can join its clubs.</p>
      )}
    </>
  );
}

/** A college's clubs. Its representatives start them; its students join them. */
export function CommunityClubsScreen({ id, initial }: { id: string; initial: Community | null }) {
  return (
    <CommunityFrame id={id} initial={initial} tab="clubs">
      {(community) =>
        community.kind === "college" ? (
          <Clubs community={community} />
        ) : (
          <Empty title="No clubs here">
            <p>Only colleges have clubs.</p>
          </Empty>
        )
      }
    </CommunityFrame>
  );
}
