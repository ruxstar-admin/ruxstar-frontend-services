"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";
import { Icon } from "@/components/ui";
import { Composer } from "@/components/social/Composer";
import { PostGrid } from "@/components/social/PostGrid";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { useLoad } from "@/components/vendor/use-load";
import { openEvents } from "@/lib/post-events";
import { businessEvents } from "@/lib/api/events";
import { userPosts } from "@/lib/api/social";
import { myBusinesses } from "@/lib/api/vendor";
import styles from "@/components/vendor/vendor.module.css";

function BusinessPosts({ ownerId, business }: { ownerId: string; business?: string }) {
  const pages = usePages((cursor) => userPosts(ownerId, "business", cursor, business));
  return (
    <PostGrid
      pages={pages}
      labelled
      empty={
        <Empty title={business ? "No posts from this business yet" : "No business posts yet"}>
          <p>Offers and updates you post show on your Business tab and in the feed.</p>
        </Empty>
      }
    />
  );
}

/** With the business's open events to link, when it is an organiser. */
function BusinessComposer({ organiser, ...rest }: { organiser?: string } & ComponentProps<typeof Composer>) {
  const events = useLoad(async () => (organiser ? (await businessEvents(organiser)).items : []), organiser);
  return <Composer events={openEvents(events.data ?? [])} {...rest} />;
}

/**
 * Post as one of your businesses, and every business post so far (your profile's Business tab), each with its business and time.
 * A draft can't post until it is published. Same as the app.
 */
export function VendorPostsScreen({ business }: { business?: string }) {
  const me = useMe();
  const businesses = useLoad(myBusinesses);
  const [picked, setPicked] = useState<string | null>(null);
  const [posted, setPosted] = useState(0);
  const [from, setFrom] = useState<string | undefined>();
  if (!me) return null;

  const list = businesses.data ?? [];
  const at = list.find((b) => b.id === (picked ?? business)) ?? list.find((b) => b.status !== "draft") ?? list[0];
  const draft = at?.status === "draft";
  const organiser = at?.module === "events" && !draft ? at.id : undefined;

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Posts</h1>
      {list.length > 1 && (
        <div className={styles.pickers} role="group" aria-label="Posting for">
          <span className={styles.label}>Posting for</span>
          {list.map((b) => (
            <button key={b.id} type="button" className={styles.chip} aria-pressed={b.id === at?.id} onClick={() => setPicked(b.id)}>
              {b.status === "draft" ? `${b.name} (draft)` : b.name}
            </button>
          ))}
        </div>
      )}
      {draft && (
        <div className={styles.note} role="status">
          <Icon name="info" size={20} />
          <span>
            {`${at.name} is still a draft. Finish its setup and publish it before you post for it. `}
            <Link href={`/vendor/businesses/${at.id}`}>Finish setup</Link>
          </span>
        </div>
      )}
      <BusinessComposer key={organiser ?? "any"} organiser={organiser} taggable={!!at && at.module !== "events"} me={me} kind="business" businessId={at?.id} destination={at?.name} locked={draft || !businesses.data} onPosted={() => setPosted((n) => n + 1)} />
      <h2 className={styles.overline}>{from ? `Posts from ${list.find((b) => b.id === from)?.name}` : "Posts from all your businesses"}</h2>
      {list.length > 1 && (
        <div className={styles.chips} role="group" aria-label="Show posts from">
          {[{ id: undefined, name: "All businesses" }, ...list].map((b) => (
            <button key={b.id ?? "all"} type="button" className={styles.chip} aria-pressed={from === b.id} onClick={() => setFrom(b.id)}>
              {b.name}
            </button>
          ))}
        </div>
      )}
      <BusinessPosts key={`${posted}:${from ?? "all"}`} ownerId={me.id} business={from} />
    </div>
  );
}
