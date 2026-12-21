"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ButtonLink, Icon, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useOnSignedOut } from "@/components/social/session";
import { useLoad } from "@/components/vendor/use-load";
import { businessPlaces, type ApptModule, type VendorPlace } from "@/lib/api/appointments";
import { getBusiness } from "@/lib/api/vendor";
import { capital, isApptModule, PLACE_STATUS, vendorPlaceHref, WORDS } from "@/lib/appointments";
import social from "@/components/social/social.module.css";
import styles from "@/components/vendor/vendor.module.css";

function PlaceRow({ place }: { place: VendorPlace }) {
  const words = WORDS[place.module];
  const status = PLACE_STATUS[place.status];
  const staff = place.staffList.length;
  return (
    <Link href={vendorPlaceHref(place.module, place.id)} className={styles.row}>
      <Icon name={words.icon} size={20} />
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>{place.name}</span>
        <span className={styles.rowLine}>{`${place.venue.city} · ${staff} ${staff === 1 ? words.staff : words.staffs}`}</span>
        <span className={styles.rowLine}>
          {place.status === "draft"
            ? place.missing.length
              ? `To do: ${place.missing[0]}`
              : "Ready to publish"
            : `${place.upcoming} ${place.upcoming === 1 ? "appointment" : "appointments"} to come`}
        </span>
      </span>
      <Tag tone={status.tone}>{status.label}</Tag>
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

function Places({ id, module }: { id: string; module: ApptModule }) {
  const onSignedOut = useOnSignedOut();
  const words = WORDS[module];
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => businessPlaces(module, id, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
  const create = `/vendor/businesses/${id}/places/new`;

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={3} />;
  if (error && !items.length) return <Failed error={error} onRetry={reload} />;

  return (
    <div className={styles.page}>
      <Back href={`/vendor/businesses/${id}`}>Business</Back>
      <div className={styles.head}>
        <h1 className={styles.title}>{capital(words.places)}</h1>
        {items.length > 0 && (
          <ButtonLink href={create} icon={<Icon name="plus" size={18} />}>
            {`New ${words.place}`}
          </ButtonLink>
        )}
      </div>
      {items.length ? (
        <>
          <ul className={styles.rows}>
            {items.map((p) => (
              <li key={p.id}>
                <PlaceRow place={p} />
              </li>
            ))}
          </ul>
          {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
          {loadingMore && <Skeleton height={72} radius={16} />}
        </>
      ) : (
        <Empty title={`No ${words.places} yet`}>
          <p>{`Add your ${words.place}, then its ${words.staffs} with their hours and its ${words.services} with prices. It’s a draft until you publish it.`}</p>
          <ButtonLink href={create} icon={<Icon name="plus" size={18} />}>
            {`New ${words.place}`}
          </ButtonLink>
        </Empty>
      )}
    </div>
  );
}

/** A salon or clinic business's places, newest first, and the way to add one. */
export function BusinessPlacesScreen({ id }: { id: string }) {
  const business = useLoad(() => getBusiness(id), id);
  if (business.data) {
    const kind = business.data.module;
    if (isApptModule(kind)) return <Places id={id} module={kind} />;
    return (
      <Empty title="Not a salon or clinic">
        <p>Salons and clinics are added to Salon & Spa or Hospitals & Clinics businesses.</p>
      </Empty>
    );
  }
  if (business.error) return <Failed error={business.error} onRetry={business.reload} />;
  return <Loading rows={3} />;
}
