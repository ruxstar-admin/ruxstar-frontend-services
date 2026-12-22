"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ButtonLink, Icon, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useOnSignedOut } from "@/components/social/session";
import { useLoad } from "@/components/vendor/use-load";
import { businessGyms, type VendorGym } from "@/lib/api/gym";
import { getBusiness } from "@/lib/api/vendor";
import { GYM_STATUS, plural, vendorGymHref } from "@/lib/gym";
import social from "@/components/social/social.module.css";
import styles from "@/components/vendor/vendor.module.css";

function GymRow({ gym }: { gym: VendorGym }) {
  const status = GYM_STATUS[gym.status];
  const onSale = gym.plans.filter((p) => p.enabled).length;
  return (
    <Link href={vendorGymHref(gym.id)} className={styles.row}>
      <Icon name="dumbbell" size={20} />
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>{gym.name}</span>
        <span className={styles.rowLine}>{`${gym.venue.city} · ${plural(onSale, "plan")} on sale`}</span>
        <span className={styles.rowLine}>
          {gym.status === "draft" ? (gym.missing.length ? `To do: ${gym.missing[0]}` : "Ready to publish") : `${plural(gym.members.active, "active member")}`}
        </span>
      </span>
      <Tag tone={status.tone}>{status.label}</Tag>
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

function Gyms({ id }: { id: string }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => businessGyms(id, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
  const create = `/vendor/businesses/${id}/gyms/new`;

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={3} />;
  if (error && !items.length) return <Failed error={error} onRetry={reload} />;

  return (
    <div className={styles.page}>
      <Back href={`/vendor/businesses/${id}`}>Business</Back>
      <div className={styles.head}>
        <h1 className={styles.title}>Gyms</h1>
        {items.length > 0 && (
          <ButtonLink href={create} icon={<Icon name="plus" size={18} />}>
            New gym
          </ButtonLink>
        )}
      </div>
      {items.length ? (
        <>
          <ul className={styles.rows}>
            {items.map((g) => (
              <li key={g.id}>
                <GymRow gym={g} />
              </li>
            ))}
          </ul>
          {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
          {loadingMore && <Skeleton height={72} radius={16} />}
        </>
      ) : (
        <Empty title="No gyms yet">
          <p>Add your gym with its hours, facilities and plans, then photos. It’s a draft until you publish it.</p>
          <ButtonLink href={create} icon={<Icon name="plus" size={18} />}>
            New gym
          </ButtonLink>
        </Empty>
      )}
    </div>
  );
}

/** A gym business's gyms, oldest first, and the way to add one. */
export function BusinessGymsScreen({ id }: { id: string }) {
  const business = useLoad(() => getBusiness(id), id);
  if (business.data) {
    if (business.data.module === "gym") return <Gyms id={id} />;
    return (
      <Empty title="Not a gym business">
        <p>Gyms are added to Gyms & fitness centres businesses.</p>
      </Empty>
    );
  }
  if (business.error) return <Failed error={business.error} onRetry={business.reload} />;
  return <Loading rows={3} />;
}
