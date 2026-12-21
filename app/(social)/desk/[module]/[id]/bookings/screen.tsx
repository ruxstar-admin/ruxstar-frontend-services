"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Icon, Segmented, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Back } from "@/components/vendor/parts";
import { useApptDesk } from "@/components/appointments/desk";
import { formError } from "@/lib/api/account";
import { money } from "@/lib/api/shops";
import { deskAppointments, type ApptModule, type DeskAppointment, type DeskBookingsView } from "@/lib/api/appointments";
import { APPT_STATUS, WORDS, whenText } from "@/lib/appointments";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";

const VIEWS = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "all", label: "All" },
] as const;

function AppointmentRow({ module, item }: { module: ApptModule; item: DeskAppointment }) {
  const status = APPT_STATUS[item.status];
  return (
    <Link href={`/desk/${module}/bookings/${item.id}`} className={order.row}>
      <span className={order.rowIcon}>
        <Icon name={WORDS[module].icon} size={20} />
      </span>
      <span className={order.rowText}>
        <span className={order.rowTitle}>{item.patient?.name ?? item.customer.name}</span>
        <span className={order.small}>{`${item.staff.name} · ${whenText(item.startAt, item.endAt)}`}</span>
        <span className={order.faint}>{[item.services.map((s) => s.name).join(", "), money(item.price.total), `#${item.orderNo}`].join(" · ")}</span>
      </span>
      {item.status !== "confirmed" && <Tag tone={status.tone}>{status.label}</Tag>}
      {item.arrival === "arrived" && <Tag tone="success">Arrived</Tag>}
      {item.arrival === "no_show" && <Tag tone="warning">No-show</Tag>}
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

function Appointments({ module, placeId, view }: { module: ApptModule; placeId: string; view: DeskBookingsView }) {
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => deskAppointments(module, placeId, view, cursor));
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
    const who = WORDS[module].customer;
    return (
      <Empty title={view === "upcoming" ? "No appointments coming up" : "No appointments yet"}>
        <p>{view === "upcoming" ? `New appointments show up here and on the board as soon as ${who}s pay.` : "Appointments that have passed, and cancelled ones, show up here."}</p>
      </Empty>
    );
  }
  return (
    <>
      <ul className={order.rows}>
        {items.map((item) => (
          <li key={item.id}>
            <AppointmentRow module={module} item={item} />
          </li>
        ))}
      </ul>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={84} radius={16} />}
    </>
  );
}

/** A salon's or clinic's appointments for its owner and staff: who, with whom and when, newest dates first. */
export function ApptBookingsScreen({ module, id }: { module: ApptModule; id: string }) {
  const { place } = useApptDesk(module, id);
  const [view, setView] = useState<DeskBookingsView>("upcoming");
  return (
    <div className={order.page}>
      <Back href={`/desk/${module}/${id}`}>Board</Back>
      <h1 className={order.title}>{place ? `Appointments · ${place.name}` : "Appointments"}</h1>
      <Segmented label="Which appointments" options={VIEWS} value={view} onChange={setView} />
      <Appointments key={view} module={module} placeId={id} view={view} />
    </div>
  );
}
