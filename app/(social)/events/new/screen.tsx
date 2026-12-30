"use client";

import Link from "next/link";
import { ButtonLink, Icon, type IconName } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { canPost, myCommunities } from "@/lib/api/communities";
import { myBusinesses } from "@/lib/api/vendor";
import vendor from "@/components/vendor/vendor.module.css";

function Host({ href, icon, name, line }: { href: string; icon: IconName; name: string; line: string }) {
  return (
    <li>
      <Link href={href} className={vendor.row}>
        <Icon name={icon} size={20} />
        <span className={vendor.rowText}>
          <span className={vendor.rowTitle}>{name}</span>
          <span className={vendor.rowLine}>{line}</span>
        </span>
        <Icon name="chevron-right" size={18} />
      </Link>
    </li>
  );
}

function Hosts() {
  const { data, error, reload } = useLoad(async () => {
    // Someone who never opened a business has none to list, and that's fine.
    const [businesses, communities] = await Promise.all([myBusinesses().catch(() => []), myCommunities()]);
    return { businesses: businesses.filter((b) => b.module === "events"), communities: communities.items.filter((c) => canPost(c.myRole)) };
  });
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading rows={2} />;
  const none = !data.businesses.length && !data.communities.length;
  return (
    <>
      {!none && (
        <>
          <p className={vendor.intro}>Who is putting it on?</p>
          <ul className={vendor.rows}>
            {data.businesses.map((b) => (
              <Host key={b.id} href={`/vendor/businesses/${b.id}/events/new`} icon="store" name={b.name} line="Your events business" />
            ))}
            {data.communities.map((c) => (
              <Host key={c.id} href={`/communities/${c.id}/events/new`} icon="users" name={c.name} line="A community you run" />
            ))}
          </ul>
        </>
      )}
      <Empty title={none ? "Events need a host" : "Another host?"}>
        <p>Add an events business to sell tickets, or start a community to put on free events.</p>
        <div className={vendor.actions}>
          <ButtonLink href="/vendor/businesses/new">Add an events business</ButtonLink>
          <ButtonLink href="/communities/new" variant="secondary">
            Start a community
          </ButtonLink>
        </div>
      </Empty>
    </>
  );
}

/** Where "Create event" goes: pick the business or community that puts it on. Same as the app. */
export function NewEventScreen() {
  const me = useMe();
  return (
    <div className={vendor.page}>
      <Back href="/discover?category=events">Events</Back>
      <h1 className={vendor.title}>Create an event</h1>
      {me === undefined ? (
        <Loading rows={2} />
      ) : me === null ? (
        <Empty title="Sign in to create an event">
          <ButtonLink href="/signin?next=/events/new">Sign in</ButtonLink>
        </Empty>
      ) : (
        <Hosts />
      )}
    </div>
  );
}
