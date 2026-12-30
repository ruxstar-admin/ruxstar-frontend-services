"use client";

import { useEffect, useState } from "react";
import { MyCommunities } from "@/components/communities/MyCommunities";
import { Composer } from "@/components/social/Composer";
import { Empty, PostList } from "@/components/social/PostList";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Icon, Segmented } from "@/components/ui";
import { feed, type FeedTab, type Post } from "@/lib/api/social";
import styles from "@/components/social/social.module.css";

const TABS: { value: FeedTab | "communities"; label: string }[] = [
  { value: "for_you", label: "For you" },
  { value: "following", label: "Following" },
  { value: "communities", label: "Communities" },
];

function Tab({ tab, posted }: { tab: FeedTab; posted: Post | null }) {
  const onSignedOut = useOnSignedOut();
  const pages = usePages((cursor) => feed(tab, cursor));
  const { error, setItems } = pages;

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  useEffect(() => {
    if (posted) setItems((list) => (list.some((p) => p.id === posted.id) ? list : [posted, ...list]));
  }, [posted, setItems]);

  return (
    <PostList
      pages={pages}
      canDismiss
      empty={
        tab === "following" ? (
          <Empty title="No one to show yet">
            <p>Follow people or join communities, and their posts show up here, newest first.</p>
            <ButtonLink href="/search" variant="secondary">
              Find people
            </ButtonLink>
          </Empty>
        ) : (
          <Empty title="Nothing here yet">
            <p>Be the first to post something. It shows up here for everyone on Ruxstar.</p>
          </Empty>
        )
      }
    />
  );
}

/** For you ranks the week's posts by likes and comments; Following is people you follow and your communities; Communities lists the ones you are in. Signed in only. */
export function FeedScreen({ communities = false }: { communities?: boolean }) {
  const me = useMe();
  const [tab, setTab] = useState<FeedTab | "communities">(communities ? "communities" : "for_you");
  const [posted, setPosted] = useState<Post | null>(null);
  const [loads, setLoads] = useState(0);

  return (
    <div className={styles.column}>
      <h1 className="sr-only">Feed</h1>
      {me && tab !== "communities" && <Composer me={me} onPosted={setPosted} />}
      <div className={styles.feedBar}>
        <Segmented label="Feed" options={TABS} value={tab} onChange={setTab} />
        {tab !== "communities" && (
          <Button
            variant="ghost"
            aria-label="Refresh feed"
            onClick={() => {
              setPosted(null);
              setLoads((n) => n + 1);
            }}
          >
            <Icon name="refresh" size={18} />
          </Button>
        )}
      </div>
      {tab === "communities" ? <MyCommunities /> : <Tab key={`${tab}-${loads}`} tab={tab} posted={posted} />}
    </div>
  );
}
