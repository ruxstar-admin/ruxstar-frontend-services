"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, ButtonLink, Icon, Segmented, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { formError } from "@/lib/api/account";
import { myMemberships, type Membership, type MyMembershipsView } from "@/lib/api/gym";
import { dayShort, daysLeftText, istToday, membershipHref, STATE_LABEL } from "@/lib/gym";
import social from "@/components/social/social.module.css";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";

const TABS: { value: MyMembershipsView; label: string }[] = [
  { value: "current", label: "Current" },
  { value: "past", label: "Past" },
];

function MembershipRow({ item, today }: { item: Membership; today: string }) {
  const state = STATE_LABEL[item.state];
  const dates = item.startDate === item.endDate ? dayShort(item.startDate) : `${dayShort(item.startDate)} to ${dayShort(item.endDate)}`;
  return (
    <Link href={membershipHref(item.id)} className={order.row}>
      <span className={order.rowIcon}>
        <Icon name="dumbbell" size={20} />
      </span>
      <span className={order.rowText}>
        <span className={order.rowTitle}>{item.gym.name}</span>
        <span className={order.small}>{`${item.plan.label} · ${dates}`}</span>
        <span className={order.faint}>{[daysLeftText(item, today), `#${item.orderNo}`].filter(Boolean).join(" · ")}</span>
      </span>
      <Tag tone={state.tone}>{state.label}</Tag>
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

function Memberships({ view }: { view: MyMembershipsView }) {
  const onSignedOut = useOnSignedOut();
  const [today] = useState(() => istToday());
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => myMemberships(view, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) {
    return (
      <div className={order.rows} aria-busy>
        <Skeleton height={84} radius={16} />
        <Skeleton height={84} radius={16} />
      </div>
    );
  }
  if (error && items.length === 0) {
    return (
      <div className={social.failed} role="alert">
        <p>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (items.length === 0) {
    return view === "current" ? (
      <Empty title="No gym membership right now">
        <p>Join a gym or fitness centre near you: monthly plans, day passes and trials, with a pass to scan at the desk.</p>
        <ButtonLink href="/discover?category=gym" variant="secondary">
          Find a gym
        </ButtonLink>
      </Empty>
    ) : (
      <Empty title="No past memberships">
        <p>Memberships that have ended, and cancelled ones, show up here.</p>
      </Empty>
    );
  }
  return (
    <>
      <ul className={order.rows}>
        {items.map((item) => (
          <li key={item.id}>
            <MembershipRow item={item} today={today} />
          </li>
        ))}
      </ul>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={84} radius={16} />}
    </>
  );
}

/** Your gym memberships: current ones (unpaid, starting soon or running), then past and cancelled ones. */
export function GymMembershipsScreen({ initialTab }: { initialTab: MyMembershipsView }) {
  const [tab, setTab] = useState<MyMembershipsView>(initialTab);
  return (
    <div className={order.page}>
      <div className={shop.headRow}>
        <h1 className={order.title}>Your gym memberships</h1>
        <div className={shop.headActions}>
          <ButtonLink href="/discover?category=gym" variant="secondary" icon={<Icon name="search" size={16} />}>
            Find gyms
          </ButtonLink>
        </div>
      </div>
      <Segmented label="Which memberships" options={TABS} value={tab} onChange={setTab} />
      <Memberships key={tab} view={tab} />
    </div>
  );
}
