"use client";

import { useCallback } from "react";
import { CommunityFrame } from "@/components/communities/CommunityFrame";
import { Empty, PostList } from "@/components/social/PostList";
import { usePages } from "@/components/social/use-pages";
import { communityAnnouncements, type Community } from "@/lib/api/communities";

function Announcements({ community }: { community: Community }) {
  const pages = usePages((cursor) => communityAnnouncements(community.id, cursor));
  const admin = community.myRole === "admin";
  const { setItems } = pages;
  // Unmarking one takes it off this list.
  const keepMarked = useCallback<typeof setItems>(
    (next) => setItems((list) => (typeof next === "function" ? next(list) : next).filter((p) => p.announcement)),
    [setItems],
  );
  return (
    <PostList
      pages={{ ...pages, setItems: keepMarked }}
      canRemove={admin}
      canAnnounce={admin}
      empty={
        <Empty title="No announcements yet">
          <p>{admin ? "Post as an announcement, or mark a post from its menu, and its members are told." : "Its admins’ announcements show here."}</p>
        </Empty>
      }
    />
  );
}

/** A community's posts its admins marked as announcements. */
export function CommunityAnnouncementsScreen({ id, initial }: { id: string; initial: Community | null }) {
  return (
    <CommunityFrame id={id} initial={initial} tab="announcements">
      {(community) => <Announcements community={community} />}
    </CommunityFrame>
  );
}
