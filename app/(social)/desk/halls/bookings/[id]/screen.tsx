"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, ButtonLink, Icon, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { useHallsDesk } from "@/components/halls/desk";
import { PriceLine } from "@/components/turf/booking";
import { useActionKey } from "@/components/turf/desk";
import { DamageBox, DepositBox } from "@/components/halls/Deposit";
import { BookedServices } from "@/components/halls/Services";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { deskBooking, deskCancel, deskCancelUnpaid, type DeskBooking } from "@/lib/api/halls";
import { money } from "@/lib/api/shops";
import { offerWord } from "@/lib/coupons";
import { BOOKING_STATUS, CHARGE_LABEL, dayShort, dayText, deskHref, FOOD_LABEL, monthOf, PAYMENT_LABEL, plural, rangeText, SESSION_LABEL, timeText } from "@/lib/halls";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";

type Cancelling = "full" | "unpaid";

function CancelBox({ item, kind, onChanged, onClose }: { item: DeskBooking; kind: Cancelling; onChanged: (next: DeskBooking) => void; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const why = reason.trim();
  const unpaid = kind === "unpaid";
  const ready = unpaid ? why.length === 0 || why.length >= 5 : why.length >= 5;

  const cancel = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const next = unpaid ? await deskCancelUnpaid(item.id, why || undefined, key.keyFor(`unpaid:${why}`)) : await deskCancel(item.id, why, key.keyFor(`full:${why}`));
      key.settle();
      onChanged(next);
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={order.news}>
      <strong>{unpaid ? "Cancel for the unpaid balance?" : "Cancel this booking?"}</strong>
      <p className={order.small}>
        {unpaid
          ? `The balance of ${money(item.payment.due)} wasn’t paid by the due date. The customer gets back what cancelling it themselves today would give, by the booking’s refund rule, and the rest stays with you.`
          : `${money(item.payment.paid)} goes back to the customer, platform fee included${item.deposit?.state === "held" ? `, and the ${money(item.deposit.amount)} deposit too` : ""}. The date opens up for others.`}
      </p>
      <TextArea
        label={unpaid ? "Tell the customer why (optional)" : "Tell the customer why"}
        value={reason}
        onChange={setReason}
        max={300}
        placeholder={unpaid ? "Like “We called twice about the balance”" : "Like “The hall is under repair that week”"}
      />
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <div className={order.actions}>
        <Button variant="danger" loading={busy} disabled={!ready} onClick={() => void cancel()}>
          {unpaid ? "Cancel for the unpaid balance" : "Cancel with full refund"}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Keep it
        </Button>
      </div>
    </div>
  );
}

function BookingView({ item, onChanged }: { item: DeskBooking; onChanged: (next: DeskBooking) => void }) {
  const { venue, can } = useHallsDesk(item.venue.id);
  const [cancelling, setCancelling] = useState<Cancelling | null>(null);
  const status = BOOKING_STATUS[item.status];
  const mayCancel = can("halls.cancel");
  const paid = item.payments.filter((p) => p.paidAt);
  const cancelledBy =
    item.cancelledBy === "customer"
      ? "Cancelled by the customer"
      : item.cancelledBy === "ruxstar"
        ? "Cancelled by Ruxstar"
        : item.unpaidBalance
          ? "Cancelled by the venue for the unpaid balance"
          : "Cancelled by the venue";
  return (
    <div className={order.page}>
      <Back href={`/desk/halls/${item.venue.id}/bookings`}>Bookings</Back>
      <div className={order.titleRow}>
        <div>
          <h1 className={order.title}>{item.customer.name}</h1>
          <p className={order.small}>{`${item.venue.name} · ${item.hall.name}`}</p>
          <p className={order.small}>{`${dayShort(item.date)} · ${SESSION_LABEL[item.session]}, ${rangeText(item.start, item.end)}`}</p>
        </div>
        <Tag tone={item.status === "confirmed" && item.payment.overdue ? "warning" : status.tone}>{item.status === "confirmed" && item.payment.overdue ? "Balance overdue" : status.label}</Tag>
      </div>

      {item.customer.phone && (
        <ButtonLink href={`tel:${item.customer.phone}`} variant="secondary" icon={<Icon name="phone" size={16} />}>
          {`Call ${item.customer.phone}`}
        </ButtonLink>
      )}
      {item.status === "awaiting_payment" && (
        <div className={order.news}>
          <strong>Not paid yet</strong>
          <p className={order.small}>The session is held while the customer pays the advance. It frees up if the payment doesn’t come through.</p>
        </div>
      )}
      {item.status === "confirmed" && item.payment.due > 0 && item.payment.balanceDueAt && (
        <div className={order.news}>
          <strong>{item.payment.overdue ? "The balance is overdue" : `${money(item.payment.due)} ${item.deposit?.state === "due" ? "balance and deposit" : "balance"} to come`}</strong>
          <p className={order.small}>
            {item.payment.overdue
              ? `${money(item.payment.due)} was due by ${dayText(item.payment.balanceDueAt)}. You can cancel it, refunding what the customer would get cancelling today, or wait for them to pay.`
              : `The customer pays it online by ${dayText(item.payment.balanceDueAt)}. You’ll get a notification when they do.`}
          </p>
        </div>
      )}
      {item.status === "cancelled" && (
        <p className={order.small}>{item.refund && item.refund.amount > 0 ? `${cancelledBy} · ${money(item.refund.amount)} refunded` : cancelledBy}</p>
      )}
      {item.status === "cancelled" && item.reason && <p className={order.small}>{item.reason}</p>}
      {item.refunds.map((r, i) => (
        <div key={i} className={order.news}>
          <p className={order.small}>{r.status === "done" ? `${money(r.amount)} refunded to the customer.` : `Refunding ${money(r.amount)} to the customer…`}</p>
        </div>
      ))}

      {item.deposit && <DepositBox deposit={item.deposit} viewer="venue" />}
      {item.canClaimDeposit && mayCancel && <DamageBox item={item} onChanged={onChanged} />}

      <section className={order.section}>
        <h2 className={order.overline}>{item.guests !== null ? `Booked · ${plural(item.guests, "guest")}` : "Booked"}</h2>
        <div className={order.rows}>
          <div className={order.row}>
            <span className={order.rowText}>
              <span className={order.rowTitle}>{item.package?.name ?? "Hall Only"}</span>
              {item.package?.kind === "catering" && (
                <span className={order.faint}>
                  {[item.package.food ? FOOD_LABEL[item.package.food] : null, `${plural(item.package.plates, "plate")} × ${money(item.package.platePrice ?? 0)}`].filter(Boolean).join(" · ")}
                </span>
              )}
              {item.package?.menu && <span className={order.faint}>{item.package.menu}</span>}
            </span>
          </div>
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
        {item.note && <p className={order.small}>{`Note: ${item.note}`}</p>}
      </section>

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
          {item.price.platformFee > 0 && <PriceLine label="Ruxstar’s platform fee" amount={item.price.platformFee} />}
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
        {venue?.owner && <span className={order.small}>{`Your share: ${money(item.vendorShare)}`}</span>}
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
        <span>{`Customer’s rule: ${item.refundRule} If you cancel, they get everything back.`}</span>
      </div>

      {cancelling ? (
        <CancelBox
          key={cancelling}
          item={item}
          kind={cancelling}
          onChanged={(next) => {
            setCancelling(null);
            onChanged(next);
          }}
          onClose={() => setCancelling(null)}
        />
      ) : (
        mayCancel &&
        (item.canCancel || item.canCancelUnpaid) && (
          <div className={order.actions}>
            {item.canCancelUnpaid && (
              <button type="button" className={events.textLink} data-danger onClick={() => setCancelling("unpaid")}>
                Cancel for the unpaid balance
              </button>
            )}
            {item.canCancel && (
              <button type="button" className={events.textLink} data-danger onClick={() => setCancelling("full")}>
                Cancel with a full refund
              </button>
            )}
          </div>
        )
      )}
      {(item.canCancel || item.canCancelUnpaid) && venue && !mayCancel && <p className={order.faint}>You can’t cancel bookings here. Ask the owner to allow it.</p>}

      <Link className={order.small} href={`${deskHref(item.venue.id)}?month=${monthOf(item.date)}&hall=${item.hall.id}`}>
        See it on the calendar
      </Link>
    </div>
  );
}

/** One hall booking for the venue's owner and team: the customer, what they booked, what's paid and due, and cancelling. */
export function HallDeskBookingScreen({ id }: { id: string }) {
  const { data, error, reload, setData } = useLoad(() => deskBooking(id), id);

  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [reload]);

  if (data) return <BookingView item={data} onChanged={setData} />;
  if (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
      return (
        <Empty title="Booking not found">
          <p>It may be at a venue you don’t run.</p>
          <ButtonLink href="/desk/halls" variant="secondary">
            Venues
          </ButtonLink>
        </Empty>
      );
    }
    return <Failed error={error} onRetry={reload} />;
  }
  return <Loading rows={4} />;
}
