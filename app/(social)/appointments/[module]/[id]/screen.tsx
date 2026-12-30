"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { InvoiceLinks } from "@/components/invoices/InvoiceLinks";
import { formError } from "@/lib/api/account";
import { cancelAppointment, getAppointment, payAppointment, type Appointment, type ApptModule } from "@/lib/api/appointments";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { money } from "@/lib/api/shops";
import { offerWord } from "@/lib/coupons";
import { APPT_STATUS, capital, dayShort, directionsUrl, istParts, minutesText, patientText, placeHref, timeText, whenText, WORDS } from "@/lib/appointments";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";
import { MoveBox } from "@/components/appointments/MoveBox";
import { PendingPayment } from "@/components/shop/PendingPayment";

/** While it waits for payment, each look also asks Cashfree whether it was paid. */
const POLL_MS = 8000;

/** Its own chunk: only appointments that can have a review download it. */
const Rate = dynamic(() => import("@/components/reviews/Reviews").then((m) => m.Rate));

/** Reviews open once the appointment is over or the customer was marked arrived; before that there's nothing to look up. */
const mayHaveReview = (a: Appointment, now: number) => a.status === "confirmed" && (!!a.canReview || Date.parse(a.endAt) <= now || a.arrival === "arrived");

const RATE_WORDS: Record<ApptModule, { ask: string; askLine: (place: string) => string; placeholder: string }> = {
  salon: {
    ask: "Rate this salon",
    askLine: (place) => `How did it go? Your review helps others choose ${place}.`,
    placeholder: "The service, the stylist, the wait, how clean it was",
  },
  clinic: {
    ask: "Rate this clinic",
    askLine: (place) => `How was your visit? Your review helps other patients choose ${place}.`,
    placeholder: "The doctor, the staff, the wait, how clean it was",
  },
};

function cancelledLine(item: Appointment, place: string): string {
  const by = item.cancelledBy === "place" ? `Cancelled by the ${place}` : item.cancelledBy === "ruxstar" ? "Cancelled by Ruxstar" : "Cancelled";
  return item.refund && item.refund.amount > 0 ? `${by} · ${money(item.refund.amount)} back` : by;
}

function AppointmentView({ item, fresh, onChanged }: { item: Appointment; fresh: boolean; onChanged: (next: Appointment) => void }) {
  const [paying, setPaying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [moving, setMoving] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const cancelKey = useRef<string | null>(null);
  const words = WORDS[item.module];
  const status = APPT_STATUS[item.status];
  const unpaid = item.status === "awaiting_payment";
  const confirmed = item.status === "confirmed";
  const total = item.price.total;
  const back = item.refundIfCancelled;

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(tick);
  }, []);

  const pay = async () => {
    setPaying(true);
    setError(null);
    try {
      const { checkoutUrl } = await payAppointment(item.module, item.id, `${window.location.origin}/appointments?module=${item.module}`);
      window.location.assign(checkoutUrl);
    } catch (err) {
      setError(formError(err).message);
      setPaying(false);
    }
  };

  const cancel = async () => {
    setCancelling(true);
    setError(null);
    cancelKey.current ??= newIdempotencyKey();
    try {
      onChanged(await cancelAppointment(item.module, item.id, cancelKey.current));
      setConfirming(false);
      cancelKey.current = null;
    } catch (err) {
      setError(formError(err).message);
      if (!keepIdempotencyKey(err)) cancelKey.current = null;
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className={order.page}>
      {fresh && confirmed && (
        <div className={events.wait} data-offered role="status">
          <strong>{`You’re booked. See you at ${item.place.name}!`}</strong>
          <p className={order.small}>{`The ${words.place} has your appointment. We’ll tell you if anything changes.`}</p>
        </div>
      )}

      <div className={order.titleRow}>
        <div className={shop.head}>
          <h1 className={order.title}>
            <Link href={placeHref(item.module, item.place.id)} className={events.titleLink}>
              {item.place.name}
            </Link>
          </h1>
          <p className={order.small}>{whenText(item.startAt, item.endAt)}</p>
          <p className={order.small}>{item.anyStaff ? `With ${item.staff.name}, the ${words.place}’s pick` : `With ${item.staff.name}${item.staff.title ? ` · ${item.staff.title}` : ""}`}</p>
          <p className={order.small}>{`${item.place.address}, ${item.place.city}`}</p>
        </div>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>

      {unpaid && !item.paymentPending && item.payBy && (
        <div className={order.news}>
          <strong>Not paid yet</strong>
          <p className={order.small}>{`Pay by ${timeText(item.payBy)} or the time goes back.`}</p>
        </div>
      )}
      {item.place.removed && (
        <div className={order.news}>
          <strong>{`${capital(words.place)} taken down`}</strong>
          <p className={order.small}>{`Ruxstar took this ${words.place} down. Appointments that hadn’t started are cancelled and refunded in full.`}</p>
        </div>
      )}
      {item.status === "cancelled" && (
        <p className={order.small}>
          {cancelledLine(item, words.place)}
          {item.reason ? ` · ${item.reason}` : ""}
        </p>
      )}
      {item.arrival === "no_show" && <p className={order.small}>{`The ${words.place} marked you as not turned up.`}</p>}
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

      {unpaid && item.paymentPending && <PendingPayment />}
      {unpaid && !item.paymentPending && (
        <Button size="lg" loading={paying} onClick={() => void pay()}>
          {`Pay ${money(total)}`}
        </Button>
      )}

      {confirmed && (
        <a
          className={events.textLink}
          href={directionsUrl({ name: item.place.name, address: item.place.address, city: item.place.city, point: item.place.point })}
          target="_blank"
          rel="noreferrer"
        >
          Get directions
        </a>
      )}

      {item.movedFrom && <p className={order.small}>{`You changed the time. It was ${dayShort(istParts(item.movedFrom).day)}, ${timeText(item.movedFrom)}.`}</p>}
      {confirmed && item.change && (item.change.until || item.change.used) && Date.parse(item.startAt) > now && !moving && (
        <div className={order.news}>
          <strong>Need another time?</strong>
          <p className={order.small}>
            {item.change.allowed && item.change.until ? `You can change it once, until ${dayShort(istParts(item.change.until).day)}, ${timeText(item.change.until)} (India time).` : item.change.note}
          </p>
          {item.change.allowed && (
            <div>
              <Button variant="secondary" onClick={() => setMoving(true)}>
                Change the time
              </Button>
            </div>
          )}
        </div>
      )}
      {confirmed && !!item.change && !item.change.until && !item.change.used && Date.parse(item.startAt) > now && <p className={order.faint}>{item.change.note}</p>}
      {moving && <MoveBox item={item} onChanged={onChanged} onClose={() => setMoving(false)} />}

      {mayHaveReview(item, now) && (
        <Rate
          orderId={item.id}
          module={item.module}
          open={!!item.canReview}
          until={item.reviewUntil ?? null}
          words={{
            ask: RATE_WORDS[item.module].ask,
            askLine: RATE_WORDS[item.module].askLine(item.place.name),
            writeTitle: `Rate ${item.place.name}`,
            placeholder: RATE_WORDS[item.module].placeholder,
          }}
        />
      )}

      <section className={order.section}>
        <h2 className={order.overline}>{`${capital(words.services)} · ${minutesText(item.minutes)}`}</h2>
        <div className={order.rows}>
          {item.services.map((s) => (
            <div key={s.id} className={order.row}>
              <span className={order.rowText}>
                <span className={order.rowTitle}>{s.name}</span>
                <span className={order.faint}>{`${s.category.name} · ${minutesText(s.minutes)}`}</span>
              </span>
              <span className={order.rowEnd}>{money(s.price)}</span>
            </div>
          ))}
        </div>
      </section>

      {item.patient && (
        <section className={order.section}>
          <h2 className={order.overline}>Patient</h2>
          <p className={order.small}>{`${patientText(item.patient)}${item.patient.forSelf ? "" : " · booked for someone else"}`}</p>
          {item.patient.reason && <p className={order.faint}>{item.patient.reason}</p>}
        </section>
      )}
      {item.note && (
        <section className={order.section}>
          <h2 className={order.overline}>{`Your note for the ${words.place}`}</h2>
          <p className={order.small}>{item.note}</p>
        </section>
      )}

      <div className={order.panel}>
        <span className={order.faint}>{`Appointment #${item.orderNo}`}</span>
        <span>{`${money(total)}${unpaid ? " to pay" : ""}${item.price.platformFee ? `, including a ${money(item.price.platformFee)} platform fee` : ""}`}</span>
        {item.price.discount > 0 && (
          <span className={order.small}>{`${money(item.price.discount)} off${item.coupon ? ` with ${item.coupon.code} · ${offerWord(item.coupon.fundedBy, item.module)}` : ""}`}</span>
        )}
        <span className={order.faint}>{`By ${item.business.name}`}</span>
      </div>

      <div className={events.factRow}>
        <Icon name="shield" size={18} />
        <span>{item.refundRule}</span>
      </div>

      <InvoiceLinks refs={item.invoices} audience="customer" paymentOf={item.id} />

      {item.canCancel &&
        (confirming ? (
          <div className={order.news}>
            <strong>Cancel this appointment?</strong>
            <p className={order.small}>
              {unpaid
                ? "The time goes back for someone else."
                : back && back.amount > 0
                  ? `${money(back.amount)} goes back to how you paid. The time goes back for someone else.`
                  : "It’s too close to the start for a refund. The time goes back for someone else."}
            </p>
            <div className={order.actions}>
              <Button variant="danger" loading={cancelling} onClick={() => void cancel()}>
                Cancel appointment
              </Button>
              <Button variant="ghost" disabled={cancelling} onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" className={events.textLink} data-danger onClick={() => setConfirming(true)}>
            {confirmed ? "Cancel and get a refund" : "Cancel"}
          </button>
        ))}
      {confirmed && !item.canCancel && Date.parse(item.endAt) > now && <p className={order.faint}>It has started, so it can’t be cancelled now.</p>}
    </div>
  );
}

/** One salon or clinic appointment: when and with whom, directions, paying, cancelling with its refund, the invoice and the review. Same as the app. */
export function AppointmentScreen({ module, id, fresh }: { module: ApptModule; id: string; fresh: boolean }) {
  const onSignedOut = useOnSignedOut();
  const [item, setItem] = useState<Appointment | null>(null);
  const [error, setError] = useState<unknown>(null);
  const waiting = item?.status === "awaiting_payment";

  const load = useCallback(
    () =>
      getAppointment(module, id).then(
        (a) => {
          setItem(a);
          setError(null);
        },
        (err: unknown) => !onSignedOut(err) && setError(err),
      ),
    [module, id, onSignedOut],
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

  if (item) return <AppointmentView item={item} fresh={fresh} onChanged={setItem} />;
  if (error) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <Empty title={gone ? "Appointment not found" : "Could not load this appointment"}>
        <p>{formError(error).message}</p>
        {gone ? (
          <ButtonLink href={`/appointments?module=${module}`} variant="secondary">
            Your appointments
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
