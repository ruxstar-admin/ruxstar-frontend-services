"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Input } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { useLoad } from "@/components/vendor/use-load";
import { TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { getVenue, requestVisit, type VenueDetail, type Visit } from "@/lib/api/halls";
import { addDays, dayShort, istToday, rangeText, venueHref, visitHref } from "@/lib/halls";
import { ClockPick } from "./parts";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import vendor from "@/components/vendor/vendor.module.css";

const VISIT_AHEAD_DAYS = 90;
const MESSAGE_MAX = 500;

function VisitForm({ venue }: { venue: VenueDetail }) {
  const router = useRouter();
  const me = useMe();
  const [today] = useState(() => istToday());
  const [date, setDate] = useState(() => addDays(today, 1));
  const [from, setFrom] = useState("11:00");
  const [to, setTo] = useState("12:00");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Visit | null>(null);
  const attempt = useRef<{ sig: string; key: string } | null>(null);

  useEffect(() => {
    if (me === null) router.replace(`/signin?next=${encodeURIComponent(visitHref(venue.id))}`);
  }, [me, router, venue.id]);

  const problem =
    !date || date < today || date > addDays(today, VISIT_AHEAD_DAYS)
      ? `Pick a day from today up to ${VISIT_AHEAD_DAYS} days ahead.`
      : to <= from
        ? "End the time window after it starts."
        : phone && !/^[6-9]\d{9}$/.test(phone)
          ? "Enter a 10-digit mobile number."
          : null;

  const send = async () => {
    if (problem) {
      setFailure(problem);
      return;
    }
    setBusy(true);
    setFailure(null);
    const body = { date, from, to, ...(phone ? { phone } : {}), ...(message.trim() ? { message: message.trim() } : {}) };
    const sig = JSON.stringify(body);
    if (attempt.current?.sig !== sig) attempt.current = { sig, key: newIdempotencyKey() };
    try {
      setSent(await requestVisit(venue.id, body, attempt.current.key));
    } catch (err) {
      setFailure(formError(err).message);
      if (!keepIdempotencyKey(err)) attempt.current = null;
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <Empty title="Visit requested">
        <p>{`${venue.name} has your request for ${dayShort(sent.date)}, ${rangeText(sent.from, sent.to)}. You’ll get a notification when they accept, or suggest another time.`}</p>
        <ButtonLink href="/hall-bookings?tab=visits" variant="secondary">
          See your visits
        </ButtonLink>
      </Empty>
    );
  }

  return (
    <div className={order.page}>
      <div className={shop.head}>
        <h1 className={order.title}>Ask to see the venue</h1>
        <p className={order.small}>{`${venue.name} · ${venue.venue.address}, ${venue.venue.city}`}</p>
      </div>
      <p className={order.small}>Visits are free. Pick a day and a window that suits you; the venue accepts it, or suggests another time.</p>
      <section className={order.section}>
        <Input label="Day" type="date" min={today} max={addDays(today, VISIT_AHEAD_DAYS)} value={date} onChange={(e) => setDate(e.target.value)} />
        <div className={vendor.pair} data-even>
          <ClockPick label="From" value={from} onChange={setFrom} />
          <ClockPick label="Until" value={to} onChange={setTo} end />
        </div>
        <Input
          label="Phone for the venue (optional)"
          inputMode="numeric"
          autoComplete="tel-national"
          value={phone}
          maxLength={10}
          hint="Your account’s number is used when you leave this empty."
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
        />
        <TextArea label="Message (optional)" value={message} onChange={setMessage} max={MESSAGE_MAX} placeholder="The occasion, the date you have in mind, how many guests" />
      </section>
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <div className={shop.orderBar}>
        <span className={shop.orderText}>
          <strong>{date ? `${dayShort(date)} · ${rangeText(from, to)}` : "Pick a day"}</strong>
          <span className={order.faint}>{venue.name}</span>
        </span>
        <Button loading={busy} disabled={!me} onClick={() => void send()}>
          Send request
        </Button>
      </div>
    </div>
  );
}

/** A customer asks to see a venue before booking: one open request per venue. */
export function VisitScreen({ id }: { id: string }) {
  const venue = useLoad(() => getVenue(id), id);
  if (venue.data) {
    if (venue.data.status !== "live") {
      return (
        <Empty title="This venue isn’t taking visits.">
          <ButtonLink href={venueHref(id)} variant="secondary">
            Back to the venue
          </ButtonLink>
        </Empty>
      );
    }
    return <VisitForm venue={venue.data} />;
  }
  if (venue.error) {
    return (
      <Empty title={venue.error instanceof ApiError && venue.error.status === 404 ? "Venue not found" : "Could not load this venue"}>
        <p>{formError(venue.error).message}</p>
        <Button variant="secondary" icon={<Icon name="refresh" size={16} />} onClick={venue.reload}>
          Try again
        </Button>
      </Empty>
    );
  }
  return (
    <div className={order.page} aria-busy>
      <div className={shop.skeletonCard} />
    </div>
  );
}
