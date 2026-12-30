"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { InvoiceLinks } from "@/components/invoices/InvoiceLinks";
import { TextArea } from "@/components/vendor/parts";
import { PriceLine } from "@/components/turf/booking";
import { DepositBox } from "@/components/halls/Deposit";
import { BookedServices } from "@/components/halls/Services";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { cancelHallBooking, getHallBooking, payHallBalance, payHallBooking, type HallBooking } from "@/lib/api/halls";
import { money } from "@/lib/api/shops";
import { offerWord } from "@/lib/coupons";
import { BOOKING_STATUS, CHARGE_LABEL, dayShort, dayText, directionsUrl, FOOD_LABEL, PAYMENT_LABEL, plural, rangeText, SESSION_LABEL, timeText, venueHref } from "@/lib/halls";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";
import { PendingPayment } from "@/components/shop/PendingPayment";

/** While it waits for payment, each look also asks Cashfree whether it was paid. */
const POLL_MS = 8000;
const REASON_MAX = 300;

/** Its own chunk: only bookings that can have a review download it. */
const Rate = dynamic(() => import("@/components/reviews/Reviews").then((m) => m.Rate));

/** Reviews open once the event is over; before that there's nothing to look up. */
const mayHaveReview = (b: HallBooking, now: number) => b.status === "confirmed" && (!!b.canReview || Date.parse(b.endAt) <= now);

function cancelledLine(item: HallBooking): string {
  const by = item.cancelledBy === "venue" ? "Cancelled by the venue" : item.cancelledBy === "ruxstar" ? "Cancelled by Ruxstar" : "Cancelled";
  return item.refund && item.refund.amount > 0 ? `${by} · ${money(item.refund.amount)} back` : by;
}

function BookingView({ item, fresh, onChanged }: { item: HallBooking; fresh: boolean; onChanged: (next: HallBooking) => void }) {
  const [paying, setPaying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const cancelKey = useRef<string | null>(null);
  const balanceKey = useRef<string | null>(null);
  const status = BOOKING_STATUS[item.status];
  const unpaid = item.status === "awaiting_payment";
  const confirmed = item.status === "confirmed";
  const back = item.refundIfCancelled;
  const paid = item.payments.filter((p) => p.paidAt);
  const balancePaid = paid.some((p) => p.kind === "balance");
  const returnTo = () => `${window.location.origin}/hall-bookings`;

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(tick);
  }, []);

  const pay = async () => {
    setPaying(true);
    setError(null);
    try {
      const { checkoutUrl } = await payHallBooking(item.id, returnTo());
      window.location.assign(checkoutUrl);
    } catch (err) {
      setError(formError(err).message);
      setPaying(false);
    }
  };

  const payBalance = async () => {
    setPaying(true);
    setError(null);
    balanceKey.current ??= newIdempotencyKey();
    try {
      const { checkoutUrl } = await payHallBalance(item.id, returnTo(), balanceKey.current);
      window.location.assign(checkoutUrl);
    } catch (err) {
      setError(formError(err).message);
      if (!keepIdempotencyKey(err)) balanceKey.current = null;
      setPaying(false);
    }
  };

  const reasonText = reason.trim();
  const reasonProblem = reasonText && reasonText.length < 2 ? "Say a little more, or leave it empty." : null;

  const cancel = async () => {
    if (reasonProblem) return;
    setCancelling(true);
    setError(null);
    cancelKey.current ??= newIdempotencyKey();
    try {
      onChanged(await cancelHallBooking(item.id, reasonText || undefined, cancelKey.current));
      setConfirming(false);
      cancelKey.current = null;
    } catch (err) {
      setError(formError(err).message);
      if (!keepIdempotencyKey(err)) cancelKey.current = null;
    } finally {
      setCancelling(false);
    }
  };

  const depositDue = item.deposit?.state === "due" ? item.deposit.amount : 0;

  return (
    <div className={order.page}>
      {fresh && confirmed && (
        <div className={events.wait} data-offered role="status">
          <strong>{balancePaid ? "Balance paid. You’re all set." : `You’re booked at ${item.venue.name}!`}</strong>
          <p className={order.small}>
            {balancePaid || item.payment.due === 0
              ? "The venue has your booking. We’ll tell you if anything changes."
              : `The venue has your booking. Pay the ${money(item.payment.due)} balance by ${dayText(item.payment.balanceDueAt!)}.`}
          </p>
        </div>
      )}

      <div className={order.titleRow}>
        <div className={shop.head}>
          <h1 className={order.title}>
            <Link href={venueHref(item.venue.id)} className={events.titleLink}>
              {item.venue.name}
            </Link>
          </h1>
          <p className={order.small}>{`${dayShort(item.date)} · ${SESSION_LABEL[item.session]} · ${rangeText(item.start, item.end)}`}</p>
          <p className={order.small}>{[item.hall.name, item.guests ? plural(item.guests, "guest") : null].filter(Boolean).join(" · ")}</p>
          <p className={order.small}>{`${item.venue.address}, ${item.venue.city}`}</p>
        </div>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>

      {unpaid && !item.paymentPending && item.payBy && (
        <div className={order.news}>
          <strong>Not paid yet</strong>
          <p className={order.small}>{`Pay by ${timeText(item.payBy)} or the date goes back.`}</p>
        </div>
      )}
      {confirmed && item.payment.overdue && (
        <div className={order.news} role="status">
          <strong>Balance overdue</strong>
          <p className={order.small}>{`The ${money(item.payment.due)} balance${depositDue ? " and deposit" : ""} was due by ${dayText(item.payment.balanceDueAt!)}. Pay it now; until you do, the venue may cancel the booking.`}</p>
        </div>
      )}
      {item.venue.removed && (
        <div className={order.news}>
          <strong>Venue taken down</strong>
          <p className={order.small}>Ruxstar took this venue down. Bookings still to come are cancelled and refunded in full.</p>
        </div>
      )}
      {item.status === "cancelled" && (
        <p className={order.small}>
          {cancelledLine(item)}
          {item.unpaidBalance ? " · the balance wasn’t paid in time" : ""}
          {item.reason ? ` · ${item.reason}` : ""}
        </p>
      )}
      {item.refunds.map((r, i) => (
        <div key={i} className={order.news}>
          <p className={order.small}>
            {r.status === "done" ? `${money(r.amount)} refunded to how you paid. Banks take up to 7 days to show it.` : `Refunding ${money(r.amount)}…`}
          </p>
        </div>
      ))}

      {error && (
        <p className={order.error} role="alert">
          {error}
        </p>
      )}

      {item.paymentPending && <PendingPayment />}
      {unpaid && !item.paymentPending && (
        <Button size="lg" loading={paying} onClick={() => void pay()}>
          {`Pay ${money(item.payment.advance + (item.payment.balance === 0 ? depositDue : 0))}`}
        </Button>
      )}
      {item.canPayBalance && !item.paymentPending && (
        <Button size="lg" loading={paying} onClick={() => void payBalance()}>
          {`Pay the balance${depositDue ? " and deposit" : ""}, ${money(item.payment.due)}`}
        </Button>
      )}

      {item.deposit && <DepositBox deposit={item.deposit} viewer="customer" />}

      {confirmed && (
        <a className={events.textLink} href={directionsUrl({ name: item.venue.name, address: item.venue.address, city: item.venue.city, point: item.venue.point })} target="_blank" rel="noreferrer">
          Get directions
        </a>
      )}

      {mayHaveReview(item, now) && (
        <Rate
          orderId={item.id}
          module="halls"
          open={!!item.canReview}
          until={item.reviewUntil ?? null}
          words={{
            ask: "Rate this venue",
            askLine: `How did the event go? Your review helps others choose ${item.venue.name}.`,
            writeTitle: `Rate ${item.venue.name}`,
            placeholder: "The hall, the food, the staff, how it was run",
          }}
        />
      )}

      {(item.package || item.addOns.length + item.services.length > 0) && (
        <section className={order.section}>
          <h2 className={order.overline}>What’s included</h2>
          <div className={order.rows}>
            {item.package && (
              <div className={order.row}>
                <span className={order.rowText}>
                  <span className={order.rowTitle}>{item.package.name}</span>
                  <span className={order.faint}>
                    {item.package.kind === "catering"
                      ? [item.package.food ? FOOD_LABEL[item.package.food] : null, `${plural(item.package.plates, "plate")} × ${money(item.package.platePrice ?? 0)}`].filter(Boolean).join(" · ")
                      : "Hall Only"}
                  </span>
                  {item.package.menu && <span className={order.faint}>{item.package.menu}</span>}
                </span>
              </div>
            )}
            {item.addOns.map((a) => (
              <div key={a.id} className={order.row}>
                <span className={order.rowText}>
                  <span className={order.rowTitle}>{a.name}</span>
                </span>
                <span className={order.rowEnd}>{money(a.price)}</span>
              </div>
            ))}
            <BookedServices services={item.services} />
          </div>
        </section>
      )}
      {item.note && (
        <section className={order.section}>
          <h2 className={order.overline}>Your note for the venue</h2>
          <p className={order.small}>{item.note}</p>
        </section>
      )}

      <div className={order.panel}>
        <span className={order.faint}>{`Booking #${item.orderNo}`}</span>
        <dl className={order.prices}>
          <PriceLine label={`${item.hall.name}, ${SESSION_LABEL[item.session].toLowerCase()}`} amount={item.price.hall} />
          {item.price.catering > 0 && <PriceLine label="Catering" amount={item.price.catering} />}
          {item.price.addOns > 0 && <PriceLine label="Add-ons" amount={item.price.addOns} />}
          {item.price.services > 0 && <PriceLine label="Services and royalties" amount={item.price.services} />}
          {item.charges.map((c) => (
            <PriceLine key={c.kind} label={CHARGE_LABEL[c.kind]} amount={c.price} />
          ))}
          {item.price.discount > 0 && (
            <PriceLine label={item.coupon ? `Coupon ${item.coupon.code} · ${offerWord(item.coupon.fundedBy, "halls")}` : "Discount"} amount={item.price.discount} minus />
          )}
          {item.price.platformFee > 0 && <PriceLine label="Platform fee" amount={item.price.platformFee} />}
          <PriceLine label="Total" amount={item.price.total} strong />
        </dl>
        <dl className={order.prices}>
          {item.payment.balance > 0 ? (
            <>
              <PriceLine label="Advance" amount={item.payment.advance} />
              <PriceLine label={item.payment.balanceDueAt ? `Balance, due by ${dayText(item.payment.balanceDueAt)}` : "Balance"} amount={item.payment.balance} />
            </>
          ) : (
            <PriceLine label="Paid in full when booking" amount={item.payment.advance} />
          )}
          {item.deposit && <PriceLine label="Refundable deposit" amount={item.deposit.amount} />}
          <PriceLine label="Paid so far" amount={item.payment.paid} strong />
          {item.payment.due > 0 && item.status !== "cancelled" && <PriceLine label="Still to pay" amount={item.payment.due} strong />}
        </dl>
        <span className={order.faint}>{`By ${item.business.name}`}</span>
      </div>

      {paid.length > 0 && (
        <section className={order.section}>
          <h2 className={order.overline}>Payments made</h2>
          <div className={order.rows}>
            {paid.map((p, i) => (
              <div key={i} className={order.row}>
                <span className={order.rowText}>
                  <span className={order.rowTitle}>{PAYMENT_LABEL[p.kind]}</span>
                  <span className={order.faint}>{`${dayText(p.paidAt!)}, ${timeText(p.paidAt!)}`}</span>
                </span>
                <span className={order.rowEnd}>{money(p.amount)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className={events.factRow}>
        <Icon name="shield" size={18} />
        <span>{item.refundRule}</span>
      </div>

      <InvoiceLinks refs={item.invoices} audience="customer" paymentOf={item.id} />

      {item.canCancel &&
        (confirming ? (
          <div className={order.news}>
            <strong>Cancel this booking?</strong>
            <p className={order.small}>
              {unpaid
                ? "The date goes back for someone else."
                : back && back.amount > 0
                  ? `${money(back.amount)} (${back.percent}% of what you paid) goes back to how you paid. The date goes back for someone else.`
                  : "It’s too close to the event for a refund. The date goes back for someone else."}
              {item.deposit?.state === "held" ? ` The ${money(item.deposit.amount)} deposit comes back in full.` : ""}
            </p>
            {!unpaid && <TextArea label="Why (optional)" value={reason} onChange={setReason} max={REASON_MAX} placeholder="The venue sees this" error={reasonProblem ?? undefined} />}
            <div className={order.actions}>
              <Button variant="danger" loading={cancelling} onClick={() => void cancel()}>
                Cancel booking
              </Button>
              <Button variant="ghost" disabled={cancelling} onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" className={events.textLink} data-danger onClick={() => setConfirming(true)}>
            {confirmed ? (back && back.amount > 0 ? `Cancel and get ${money(back.amount)} back` : "Cancel") : "Cancel"}
          </button>
        ))}
      {confirmed && !item.canCancel && Date.parse(item.endAt) > now && <p className={order.faint}>The event has started, so it can’t be cancelled now.</p>}
    </div>
  );
}

/** One hall booking: when and where, paying the advance and the balance, payments made, cancelling with its refund, invoices and the review. */
export function HallBookingScreen({ id, fresh }: { id: string; fresh: boolean }) {
  const onSignedOut = useOnSignedOut();
  const [item, setItem] = useState<HallBooking | null>(null);
  const [error, setError] = useState<unknown>(null);
  const waiting = item?.status === "awaiting_payment" || item?.paymentPending || (fresh && item?.canPayBalance === true && item.payments.some((p) => p.kind === "balance" && !p.paidAt));

  const load = useCallback(
    () =>
      getHallBooking(id).then(
        (b) => {
          setItem(b);
          setError(null);
        },
        (err: unknown) => !onSignedOut(err) && setError(err),
      ),
    [id, onSignedOut],
  );

  useEffect(() => {
    void load();
    const onShow = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [load]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => document.visibilityState === "visible" && void load(), POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, load]);

  if (item) return <BookingView item={item} fresh={fresh} onChanged={setItem} />;
  if (error) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <Empty title={gone ? "Booking not found" : "Could not load this booking"}>
        <p>{formError(error).message}</p>
        {gone ? (
          <ButtonLink href="/hall-bookings" variant="secondary">
            Your hall bookings
          </ButtonLink>
        ) : (
          <Button variant="secondary" icon={<Icon name="refresh" size={16} />} onClick={() => void load()}>
            Try again
          </Button>
        )}
      </Empty>
    );
  }
  return (
    <div className={order.page} aria-busy>
      <div className={shop.skeletonCard} />
    </div>
  );
}
