"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ButtonLink, Icon, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useOnSignedOut } from "@/components/social/session";
import { useLoad } from "@/components/vendor/use-load";
import { businessVenues, type VendorVenue } from "@/lib/api/halls";
import { getBusiness } from "@/lib/api/vendor";
import { plural, VENUE_STATUS, vendorVenueHref } from "@/lib/halls";
import social from "@/components/social/social.module.css";
import styles from "@/components/vendor/vendor.module.css";

function VenueRow({ venue }: { venue: VendorVenue }) {
  const status = VENUE_STATUS[venue.status];
  return (
    <Link href={vendorVenueHref(venue.id)} className={styles.row}>
      <Icon name="hall" size={20} />
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>{venue.name}</span>
        <span className={styles.rowLine}>{`${venue.venue.city} · ${plural(venue.hallList.length, "hall")}`}</span>
        <span className={styles.rowLine}>
          {venue.status === "draft" ? (venue.missing.length ? `To do: ${venue.missing[0]}` : "Ready to publish") : `${plural(venue.upcoming, "booking")} to come`}
        </span>
      </span>
      <Tag tone={status.tone}>{status.label}</Tag>
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

function Venues({ id }: { id: string }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => businessVenues(id, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
  const create = `/vendor/businesses/${id}/venues/new`;

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={3} />;
  if (error && !items.length) return <Failed error={error} onRetry={reload} />;

  return (
    <div className={styles.page}>
      <Back href={`/vendor/businesses/${id}`}>Business</Back>
      <div className={styles.head}>
        <h1 className={styles.title}>Venues</h1>
        {items.length > 0 && (
          <ButtonLink href={create} icon={<Icon name="plus" size={18} />}>
            New venue
          </ButtonLink>
        )}
      </div>
      {items.length ? (
        <>
          <ul className={styles.rows}>
            {items.map((v) => (
              <li key={v.id}>
                <VenueRow venue={v} />
              </li>
            ))}
          </ul>
          {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
          {loadingMore && <Skeleton height={72} radius={16} />}
        </>
      ) : (
        <Empty title="No venues yet">
          <p>Add your venue, then its halls with session prices, any catering packages and add-ons. It’s a draft until you publish it.</p>
          <ButtonLink href={create} icon={<Icon name="plus" size={18} />}>
            New venue
          </ButtonLink>
        </Empty>
      )}
    </div>
  );
}

/** A function hall business's venues, newest first, and the way to add one. */
export function BusinessVenuesScreen({ id }: { id: string }) {
  const business = useLoad(() => getBusiness(id), id);
  if (business.data) {
    if (business.data.module === "halls") return <Venues id={id} />;
    return (
      <Empty title="Not a function hall business">
        <p>Venues are added to Function halls & Banquets businesses.</p>
      </Empty>
    );
  }
  if (business.error) return <Failed error={business.error} onRetry={business.reload} />;
  return <Loading rows={3} />;
}
