"use client";

import { useRef, useState } from "react";
import { Button, Input, Tag } from "@/components/ui";
import { usePages } from "@/components/social/use-pages";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { deskBookings, deskSales, getDeskEvent, refundBooking, type DeskBooking } from "@/lib/api/events";
import { money } from "@/lib/api/shops";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./events.module.css";

function BookingRow({ eventId, booking, onRefunded }: { eventId: string; booking: DeskBooking; onRefunded: () => void }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());

  const refund = async () => {
    setBusy(true);
    setError(null);
    try {
      await refundBooking(eventId, booking.id, reason.trim(), attempt.current);
      onRefunded();
    } catch (err) {
      setError(formError(err).message);
      if (!keepIdempotencyKey(err)) attempt.current = newIdempotencyKey();
      setBusy(false);
    }
  };

  return (
    <li className={vendor.card}>
      <div className={vendor.spread}>
        <strong>{`Booking #${booking.orderNo}`}</strong>
        <Tag tone={booking.status === "confirmed" ? "success" : "neutral"}>{booking.status === "confirmed" ? "Confirmed" : "Cancelled"}</Tag>
      </div>
      <span>{booking.tickets.map((t) => `${t.name} (${t.tier}${t.in ? ", came in" : ""})`).join(", ")}</span>
      <span className={vendor.muted}>
        {[booking.total ? money(booking.total) : "Free", booking.refunded ? `${money(booking.refunded)} refunded` : null, booking.reason].filter(Boolean).join(" · ")}
      </span>
      {booking.canRefund &&
        (asking ? (
          <>
            <TextArea label="Why? They’re told this" value={reason} onChange={setReason} max={300} placeholder="e.g. Booked the wrong day" />
            <p className={vendor.faint}>
              {booking.total
                ? `All ${booking.tickets.length} tickets are cancelled and the full ${money(booking.total)} goes back to how they paid. This can’t be undone.`
                : `All ${booking.tickets.length} tickets are cancelled. This can’t be undone.`}
            </p>
            {error && (
              <p className={vendor.error} role="alert">
                {error}
              </p>
            )}
            <div className={vendor.actions}>
              <Button variant="danger" loading={busy} disabled={reason.trim().length < 5} onClick={() => void refund()}>
                {booking.total ? `Refund ${money(booking.total)}` : "Cancel the booking"}
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setAsking(false)}>
                Keep it
              </Button>
            </div>
          </>
        ) : (
          <div>
            <Button variant="secondary" onClick={() => setAsking(true)} aria-label={`Refund booking ${booking.orderNo}`}>
              {booking.total ? "Refund" : "Cancel booking"}
            </Button>
          </div>
        ))}
    </li>
  );
}

function Bookings({ eventId, q, onRefunded }: { eventId: string; q: string; onRefunded: () => void }) {
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => deskBookings(eventId, q || undefined, cursor));
  if (loading) return <Loading rows={2} />;
  if (error && !items.length) return <Failed error={error} onRetry={reload} />;
  if (!items.length) return <p className={vendor.muted}>{q ? "No booking matches." : "No bookings yet."}</p>;
  return (
    <>
      <ul className={styles.passes} data-list>
        {items.map((b) => (
          <BookingRow
            key={b.id}
            eventId={eventId}
            booking={b}
            onRefunded={() => {
              reload();
              onRefunded();
            }}
          />
        ))}
      </ul>
      {hasMore && (
        <div>
          <Button variant="secondary" loading={loadingMore} onClick={more}>
            Show more
          </Button>
        </div>
      )}
    </>
  );
}

function Sales({ eventId, version }: { eventId: string; version: number }) {
  const { data, error, reload } = useLoad(() => deskSales(eventId), `${eventId}:${version}`);
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading rows={1} />;
  return (
    <section className={vendor.card} aria-label="Sales">
      <dl className={vendor.stats}>
        <div>
          <dt>Collected</dt>
          <dd>{money(data.collected)}</dd>
        </div>
        <div>
          <dt>Refunded</dt>
          <dd>{money(data.refunded)}</dd>
        </div>
        <div>
          <dt>Organiser’s share</dt>
          <dd>{money(data.share)}</dd>
        </div>
        <div>
          <dt>{`Tickets, ${data.bookings} booking${data.bookings === 1 ? "" : "s"}`}</dt>
          <dd>{data.tickets}</dd>
        </div>
      </dl>
      <ul className={styles.tiers} data-plain>
        {data.tiers.map((t) => (
          <li key={t.id} className={styles.tierRow}>
            <span className={styles.tierText}>
              <span className={styles.tierName}>{t.name}</span>
              <span className={vendor.muted}>{t.price ? money(t.price) : "Free"}</span>
            </span>
            <span className={styles.tierName}>{`${t.sold} sold`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Money collected at one event, and refunding a booking in full with a reason. Same as the app. */
export function DeskSalesScreen({ id }: { id: string }) {
  const { data: event, error, reload } = useLoad(() => getDeskEvent(id), id);
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [version, setVersion] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  if (error && !event) return <Failed error={error} onRetry={reload} />;
  if (!event) return <Loading rows={3} />;
  const refunds = event.can.includes("refunds");
  const sales = event.can.includes("sales");

  return (
    <div className={vendor.page}>
      <Back href={`/gate/${id}`}>{event.title}</Back>
      <h1 className={vendor.title}>{sales ? "Sales" : "Refunds"}</h1>
      {sales && <Sales eventId={id} version={version} />}
      {refunds && (
        <section className={vendor.field} aria-label="Bookings">
          <h2 className={vendor.section}>Give a refund</h2>
          <form
            className={styles.lookup}
            onSubmit={(e) => {
              e.preventDefault();
              const text = typed.trim();
              if (text && text.length < 4) return setProblem("Type at least 4 characters.");
              setProblem(null);
              setQ(text);
            }}
          >
            <Input
              label="Find a booking"
              value={typed}
              maxLength={20}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Booking number, code or mobile"
              autoComplete="off"
              error={problem ?? undefined}
            />
            <Button type="submit">Find</Button>
          </form>
          {note && <p role="status">{note}</p>}
          <Bookings
            key={q}
            eventId={id}
            q={q}
            onRefunded={() => {
              setNote("Done. The customer was told, with your reason.");
              setVersion((v) => v + 1);
            }}
          />
        </section>
      )}
    </div>
  );
}
