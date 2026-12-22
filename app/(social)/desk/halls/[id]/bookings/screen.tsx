"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Icon, Segmented, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Back } from "@/components/vendor/parts";
import { useHallsDesk } from "@/components/halls/desk";
import { formError } from "@/lib/api/account";
import { money } from "@/lib/api/shops";
import { deskBookings, type DeskBooking, type DeskBookingsView } from "@/lib/api/halls";
import { BOOKING_STATUS, dayShort, deskBookingHref, deskHref, plural, rangeText, SESSION_LABEL } from "@/lib/halls";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";

const VIEWS = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "all", label: "All" },
] as const;

function BookingRow({ item }: { item: DeskBooking }) {
  const status = BOOKING_STATUS[item.status];
  const what = [item.hall.name, item.package?.name, item.guests !== null ? plural(item.guests, "guest") : null].filter(Boolean).join(" · ");
  return (
    <Link href={deskBookingHref(item.id)} className={order.row}>
      <span className={order.rowIcon}>
        <Icon name="hall" size={20} />
      </span>
      <span className={order.rowText}>
        <span className={order.rowTitle}>{item.customer.name}</span>
        <span className={order.small}>{`${dayShort(item.date)} · ${SESSION_LABEL[item.session]}, ${rangeText(item.start, item.end)}`}</span>
        <span className={order.faint}>{[what, money(item.price.total), `#${item.orderNo}`].join(" · ")}</span>
      </span>
      {item.status !== "confirmed" && <Tag tone={status.tone}>{status.label}</Tag>}
      {item.status === "confirmed" && item.payment.overdue && <Tag tone="warning">Balance overdue</Tag>}
      {item.status === "confirmed" && !item.payment.overdue && item.payment.due > 0 && <Tag>{`${money(item.payment.due)} due`}</Tag>}
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

function Bookings({ venueId, view }: { venueId: string; view: DeskBookingsView }) {
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => deskBookings(venueId, view, cursor));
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
      <Empty title={view === "upcoming" ? "No bookings coming up" : "No bookings yet"}>
        <p>{view === "upcoming" ? "New bookings show up here and on the calendar as soon as customers pay the advance." : "Events that have passed, and cancelled bookings, show up here."}</p>
      </Empty>
    );
  }
  return (
    <>
      <ul className={order.rows}>
        {items.map((item) => (
          <li key={item.id}>
            <BookingRow item={item} />
          </li>
        ))}
      </ul>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={84} radius={16} />}
    </>
  );
}

/** A venue's bookings for its owner and team: who, which hall and session, and what's still to pay. */
export function HallDeskBookingsScreen({ id }: { id: string }) {
  const { venue } = useHallsDesk(id);
  const [view, setView] = useState<DeskBookingsView>("upcoming");
  return (
    <div className={order.page}>
      <Back href={deskHref(id)}>Calendar</Back>
      <h1 className={order.title}>{venue ? `Bookings · ${venue.name}` : "Bookings"}</h1>
      <Segmented label="Which bookings" options={VIEWS} value={view} onChange={setView} />
      <Bookings key={view} venueId={id} view={view} />
    </div>
  );
}
