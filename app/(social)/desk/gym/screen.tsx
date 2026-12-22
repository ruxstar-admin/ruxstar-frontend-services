"use client";

import Link from "next/link";
import { Button, Icon, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useGymDesk } from "@/components/gym/desk";
import { formError } from "@/lib/api/account";
import type { DeskGym } from "@/lib/api/gym";
import { deskHref, GYM_STATUS } from "@/lib/gym";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";

function GymRow({ gym }: { gym: DeskGym }) {
  const status = GYM_STATUS[gym.status];
  return (
    <Link href={deskHref(gym.id)} className={order.row}>
      <span className={order.rowIcon}>
        <Icon name="dumbbell" size={20} />
      </span>
      <span className={order.rowText}>
        <span className={order.rowTitle}>{gym.name}</span>
        <span className={order.small}>{gym.business.name}</span>
      </span>
      {!gym.owner && <Tag>Staff</Tag>}
      {gym.status !== "live" && <Tag tone={status.tone}>{status.label}</Tag>}
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

/** Gyms for their owner and team: each one opens its front desk. */
export function DeskGymsScreen() {
  const { gyms } = useGymDesk();
  const { data, error, reload } = gyms;
  return (
    <div className={order.page}>
      <h1 className={order.title}>Gym desk</h1>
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
          {data.map((g) => (
            <li key={g.id}>
              <GymRow gym={g} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No gyms to run">
          <p>Gyms you own, or that an owner adds you to as staff, show up here.</p>
        </Empty>
      )}
    </div>
  );
}
