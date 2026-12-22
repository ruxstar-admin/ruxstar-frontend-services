"use client";

import { useEffect } from "react";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Icon, Skeleton } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { myCommunities } from "@/lib/api/communities";
import { CommunityRow } from "./CommunityRow";
import social from "@/components/social/social.module.css";
import styles from "./communities.module.css";

/** The Communities box on Messages: the ones you are in, and ways to find or start one. */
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
          Start a community
        </ButtonLink>
        <ButtonLink href="/institutions" variant="secondary" icon={<Icon name="school" size={18} />}>
          Institutions
        </ButtonLink>
      </div>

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
          <p>Join one to read its posts here, or start your own. Anyone can read and join a community.</p>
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
