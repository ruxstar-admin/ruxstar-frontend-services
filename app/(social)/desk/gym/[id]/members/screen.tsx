"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Icon, Segmented, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Back } from "@/components/vendor/parts";
import { useGymDesk } from "@/components/gym/desk";
import { formError } from "@/lib/api/account";
import { deskMembers, type DeskMembership, type MembersView } from "@/lib/api/gym";
import { dayShort, daysLeftText, deskHref, deskMemberHref, istToday, plural, STATE_LABEL } from "@/lib/gym";
import { AddMember } from "./add";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";

const VIEWS = [
  { value: "active", label: "Active" },
  { value: "expiring", label: "Ending soon" },
  { value: "upcoming", label: "Starting" },
  { value: "expired", label: "Past" },
  { value: "all", label: "All" },
] as const;

const EMPTY: Record<MembersView, { title: string; line: string }> = {
  active: { title: "No active members", line: "Members whose plan runs today show up here, frozen ones too." },
  expiring: { title: "No one ending soon", line: "Memberships ending in the next 7 days show up here, so you can remind them to renew." },
  upcoming: { title: "No one starting soon", line: "Members who’ve paid for a plan that starts later show up here." },
  expired: { title: "No past members", line: "Memberships that have ended show up here." },
  all: { title: "No members yet", line: "Everyone who pays for a plan shows up here, cancelled ones too." },
};

function MemberRow({ item, today }: { item: DeskMembership; today: string }) {
  const state = STATE_LABEL[item.state];
  const left = daysLeftText(item, today);
  return (
    <Link href={deskMemberHref(item.id)} className={order.row}>
      <span className={order.rowIcon}>
        <Icon name="user" size={20} />
      </span>
      <span className={order.rowText}>
        <span className={order.rowTitle}>{item.customer.name}</span>
        <span className={order.small}>{[item.plan.label, `${dayShort(item.startDate)} to ${dayShort(item.endDate)}`, left].filter(Boolean).join(" · ")}</span>
        <span className={order.faint}>{[plural(item.visits, "visit"), `#${item.orderNo}`, item.offline ? "Paid at the gym" : null].filter(Boolean).join(" · ")}</span>
      </span>
      {item.checkedInToday && <Tag tone="success">In today</Tag>}
      {item.state !== "active" && <Tag tone={state.tone}>{state.label}</Tag>}
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

function Members({ gymId, view }: { gymId: string; view: MembersView }) {
  const [today] = useState(() => istToday());
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => deskMembers(gymId, view, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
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
    return (
      <Empty title={EMPTY[view].title}>
        <p>{EMPTY[view].line}</p>
      </Empty>
    );
  }
  return (
    <>
      <ul className={order.rows}>
        {items.map((item) => (
          <li key={item.id}>
            <MemberRow item={item} today={today} />
          </li>
        ))}
      </ul>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={84} radius={16} />}
    </>
  );
}

/** A gym's members for its owner and team: who's active, ending soon, starting, or gone. */
export function GymDeskMembersScreen({ id }: { id: string }) {
  const { gym, can } = useGymDesk(id);
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<MembersView>("active");
  return (
    <div className={order.page}>
      <Back href={deskHref(id)}>Desk</Back>
      <h1 className={order.title}>{gym ? `Members · ${gym.name}` : "Members"}</h1>
      {can("gym.members") &&
        (adding ? (
          <AddMember gymId={id} onClose={() => setAdding(false)} />
        ) : (
          <div className={order.actions}>
            <Button variant="secondary" icon={<Icon name="plus" size={16} />} onClick={() => setAdding(true)}>
              Add a member who paid at the gym
            </Button>
          </div>
        ))}
      <Segmented label="Which members" options={VIEWS} value={view} onChange={setView} />
      <Members key={view} gymId={id} view={view} />
    </div>
  );
}
