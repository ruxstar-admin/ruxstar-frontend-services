"use client";

import { CommunityFrame } from "@/components/communities/CommunityFrame";
import { Composer } from "@/components/social/Composer";
import { Empty, PostList } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { useLoad } from "@/components/vendor/use-load";
import { openEvents } from "@/lib/post-events";
import { communityEvents } from "@/lib/api/community-events";
import { canPost, communityPosts, type Community } from "@/lib/api/communities";

function Posts({ community }: { community: Community }) {
  const me = useMe();
  const pages = usePages((cursor) => communityPosts(community.id, cursor));
  const { setItems } = pages;
  const posts = canPost(community.myRole);
  const events = useLoad(() => (posts ? communityEvents(community.id) : Promise.resolve([])), `${community.id}:${posts}`);
  return (
    <>
      {me && canPost(community.myRole) && (
        <Composer
          me={me}
          community={{ id: community.id, name: community.name, admin: community.myRole === "admin" }}
          events={openEvents(events.data ?? [])}
          onPosted={(post) => setItems((list) => [post, ...list.filter((p) => p.id !== post.id)])}
        />
      )}
      <PostList
        pages={pages}
        canRemove={community.myRole === "admin"}
        canAnnounce={community.myRole === "admin"}
        empty={
          <Empty title="No posts yet">
            <p>{canPost(community.myRole) ? "Be the first to post here." : "Its admins have not posted yet."}</p>
          </Empty>
        }
      />
    </>
  );
}

/** A community's posts, with a composer for its admins and posters. */
export function CommunityScreen({ initial }: { initial: Community }) {
  return (
    <CommunityFrame id={initial.id} initial={initial} tab="posts">
      {(community) => <Posts community={community} />}
    </CommunityFrame>
  );
}
