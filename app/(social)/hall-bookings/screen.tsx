"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Segmented, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { cancelVisit, myHallBookings, myVisits, type HallBooking, type MyBookingsView, type Visit } from "@/lib/api/halls";
import { money } from "@/lib/api/shops";
import { BOOKING_STATUS, bookingHref, dayShort, dayText, rangeText, SESSION_LABEL, venueHref, VISIT_STATUS } from "@/lib/halls";
import social from "@/components/social/social.module.css";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";

export type HallTab = MyBookingsView | "visits";
const TABS: { value: HallTab; label: string }[] = [
  { value: "current", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "visits", label: "Site visits" },
];

function BookingRow({ item }: { item: HallBooking }) {
  const status = BOOKING_STATUS[item.status];
  const owing = item.status === "confirmed" && item.payment.due > 0 && item.payment.balanceDueAt;
  return (
    <Link href={bookingHref(item.id)} className={order.row}>
      <span className={order.rowIcon}>
        <Icon name="hall" size={20} />
      </span>
      <span className={order.rowText}>
        <span className={order.rowTitle}>{item.venue.name}</span>
        <span className={order.small}>{`${dayShort(item.date)} · ${SESSION_LABEL[item.session]} · ${rangeText(item.start, item.end)}`}</span>
        <span className={order.faint}>
          {[item.hall.name, owing ? `${money(item.payment.due)} due by ${dayText(item.payment.balanceDueAt!)}` : null, `#${item.orderNo}`].filter(Boolean).join(" · ")}
        </span>
      </span>
      {item.status !== "confirmed" ? <Tag tone={status.tone}>{status.label}</Tag> : item.payment.overdue ? <Tag tone="warning">Balance overdue</Tag> : null}
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

function Bookings({ view }: { view: MyBookingsView }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => myHallBookings(view, cursor));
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
      <Empty title="No hall bookings coming up">
        <p>Book a function hall or banquet for a wedding, birthday or get-together, with catering and decoration.</p>
        <ButtonLink href="/discover?category=halls" variant="secondary">
          Find a function hall
        </ButtonLink>
      </Empty>
    ) : (
      <Empty title="No past hall bookings">
        <p>Events that are over, and cancelled bookings, show up here.</p>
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

function VisitRow({ visit, onChanged }: { visit: Visit; onChanged: (next: Visit) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef<string | null>(null);
  const status = VISIT_STATUS[visit.status];
  const moved = visit.status === "accepted" && (visit.date !== visit.asked.date || visit.from !== visit.asked.from || visit.to !== visit.asked.to);

  const cancel = async () => {
    setBusy(true);
    setError(null);
    key.current ??= newIdempotencyKey();
    try {
      onChanged(await cancelVisit(visit.id, key.current));
      key.current = null;
    } catch (err) {
      setError(formError(err).message);
      if (!keepIdempotencyKey(err)) key.current = null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={order.panel}>
      <div className={order.titleRow}>
        <Link href={venueHref(visit.venue.id)} className={events.titleLink}>
          <strong>{visit.venue.name}</strong>
        </Link>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>
      <span className={order.small}>{`${dayShort(visit.date)} · ${rangeText(visit.from, visit.to)}`}</span>
      {moved && <span className={order.faint}>{`You asked for ${dayShort(visit.asked.date)}, ${rangeText(visit.asked.from, visit.asked.to)}; the venue moved it.`}</span>}
      {visit.note && <span className={order.small}>{`From the venue: ${visit.note}`}</span>}
      {visit.message && <span className={order.faint}>{`Your message: ${visit.message}`}</span>}
      {error && (
        <p className={order.error} role="alert">
          {error}
        </p>
      )}
      {visit.canCancel && (
        <div>
          <Button variant="ghost" loading={busy} onClick={() => void cancel()}>
            Cancel the visit
          </Button>
        </div>
      )}
    </div>
  );
}

function Visits() {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload, setItems } = usePages((cursor) => myVisits(cursor));
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) {
    return (
      <div className={order.rows} aria-busy>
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
      <Empty title="No site visits">
        <p>Ask to see a venue from its page before you book. The venue accepts, or suggests another time.</p>
      </Empty>
    );
  }
  return (
    <>
      <div className={order.rows}>
        {items.map((v) => (
          <VisitRow key={v.id} visit={v} onChanged={(next) => setItems((list) => list.map((x) => (x.id === next.id ? next : x)))} />
        ))}
      </div>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={84} radius={16} />}
    </>
  );
}

/** Your function hall bookings, upcoming (and unpaid) then past and cancelled, and the venues you've asked to see. */
export function HallBookingsScreen({ initialTab }: { initialTab: HallTab }) {
  const [tab, setTab] = useState<HallTab>(initialTab);
  return (
    <div className={order.page}>
      <div className={shop.headRow}>
        <h1 className={order.title}>Your hall bookings</h1>
        <div className={shop.headActions}>
          <ButtonLink href="/discover?category=halls" variant="secondary" icon={<Icon name="search" size={16} />}>
            Find function halls
          </ButtonLink>
        </div>
      </div>
      <Segmented label="Which bookings" options={TABS} value={tab} onChange={setTab} />
      {tab === "visits" ? <Visits /> : <Bookings key={tab} view={tab} />}
    </div>
  );
}
