"use client";

import Link from "next/link";
import { Button, Icon, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useHallsDesk } from "@/components/halls/desk";
import { formError } from "@/lib/api/account";
import type { DeskVenue } from "@/lib/api/halls";
import { deskHref, plural, VENUE_STATUS } from "@/lib/halls";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";

function VenueRow({ venue }: { venue: DeskVenue }) {
  const status = VENUE_STATUS[venue.status];
  return (
    <Link href={deskHref(venue.id)} className={order.row}>
      <span className={order.rowIcon}>
        <Icon name="hall" size={20} />
      </span>
      <span className={order.rowText}>
        <span className={order.rowTitle}>{venue.name}</span>
        <span className={order.small}>{`${venue.business.name} · ${plural(venue.halls, "hall")}`}</span>
      </span>
      {!venue.owner && <Tag>Staff</Tag>}
      {venue.status !== "live" && <Tag tone={status.tone}>{status.label}</Tag>}
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

/** Function halls for their owner and team: each one opens its month calendar. */
export function DeskVenuesScreen() {
  const { venues } = useHallsDesk();
  const { data, error, reload } = venues;
  return (
    <div className={order.page}>
      <h1 className={order.title}>Function halls</h1>
      {error && !data ? (
        <div className={social.failed} role="alert">
          <p>{formError(error).message}</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <div className={order.rows} aria-busy>
          <Skeleton height={72} radius={16} />
          <Skeleton height={72} radius={16} />
        </div>
      ) : data.length ? (
        <ul className={order.rows}>
          {data.map((v) => (
            <li key={v.id}>
              <VenueRow venue={v} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No venues to run">
          <p>Venues you own, or that an owner adds you to as staff, show up here.</p>
        </Empty>
      )}
    </div>
  );
}
