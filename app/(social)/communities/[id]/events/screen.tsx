"use client";

import { CommunityFrame } from "@/components/communities/CommunityFrame";
import { EventCard } from "@/components/events/EventCard";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { Button, ButtonLink, Icon, Skeleton, Tag } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { canPost, type Community } from "@/lib/api/communities";
import { communityEvents } from "@/lib/api/community-events";
import { EVENT_STATUS } from "@/lib/events";
import social from "@/components/social/social.module.css";
import shop from "@/components/shop/shop.module.css";

function Events({ community: c }: { community: Community }) {
  const me = useMe();
  // Members-only events and drafts depend on who is asking.
  const { data, error, reload } = useLoad(() => communityEvents(c.id), `${c.id}:${me?.id ?? ""}:${c.myRole ?? ""}`);
  const runs = canPost(c.myRole);

  return (
    <>
      {runs && (
        <div>
          <ButtonLink href={`/communities/${c.id}/events/new`} variant="secondary" icon={<Icon name="plus" size={18} />}>
            New event
          </ButtonLink>
        </div>
      )}
      {error && !data ? (
        <div className={social.failed} role="alert">
          <p>{formError(error).message}</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <div aria-busy>
          <Skeleton height={240} radius={16} />
        </div>
      ) : data.length === 0 ? (
        <Empty title="No events yet">
          <p>{runs ? "Make one: free for anyone, or members only." : "Events its admins put on show up here."}</p>
        </Empty>
      ) : (
        <ul className={shop.grid}>
          {data.map((event, i) => (
            <li key={event.id}>
              {runs && event.status !== "live" && <Tag tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].label}</Tag>}
              {event.visibility === "members" && <Tag>Members only</Tag>}
              <EventCard event={event} index={i} eager={i < 2} href={runs ? `/communities/${c.id}/events/${event.id}` : undefined} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** A community's events. Its admins and posters make and run them; everyone else sees what's on and books. */
export function CommunityEventsScreen({ id, initial }: { id: string; initial: Community | null }) {
  return (
    <CommunityFrame id={id} initial={initial} tab="events">
      {(community) => <Events community={community} />}
    </CommunityFrame>
  );
}
