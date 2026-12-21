"use client";

import Link from "next/link";
import { Button, Icon, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useApptDesk } from "@/components/appointments/desk";
import { formError } from "@/lib/api/account";
import type { ApptModule, DeskPlace } from "@/lib/api/appointments";
import { capital, PLACE_STATUS, WORDS } from "@/lib/appointments";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";

function PlaceRow({ module, place }: { module: ApptModule; place: DeskPlace }) {
  const words = WORDS[module];
  const status = PLACE_STATUS[place.status];
  return (
    <Link href={`/desk/${module}/${place.id}`} className={order.row}>
      <span className={order.rowIcon}>
        <Icon name={words.icon} size={20} />
      </span>
      <span className={order.rowText}>
        <span className={order.rowTitle}>{place.name}</span>
        <span className={order.small}>{`${place.business.name} · ${place.staff} ${place.staff === 1 ? words.staff : words.staffs}`}</span>
      </span>
      {!place.owner && <Tag>Staff</Tag>}
      {place.status !== "live" && <Tag tone={status.tone}>{status.label}</Tag>}
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

/** Salons or clinics for their owner and front desk: each one opens today's board. */
export function DeskPlacesScreen({ module }: { module: ApptModule }) {
  const words = WORDS[module];
  const { places } = useApptDesk(module);
  const { data, error, reload } = places;
  return (
    <div className={order.page}>
      <h1 className={order.title}>{capital(words.places)}</h1>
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
          {data.map((p) => (
            <li key={p.id}>
              <PlaceRow module={module} place={p} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty title={`No ${words.places} to run`}>
          <p>{`${capital(words.places)} you own, or that an owner adds you to as staff, show up here.`}</p>
        </Empty>
      )}
    </div>
  );
}
