"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, ButtonLink, Icon, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { useActionKey } from "@/components/turf/desk";
import { useApptDesk } from "@/components/appointments/desk";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { money } from "@/lib/api/shops";
import { deskAppointment, deskCancel, markArrival, type ApptModule, type DeskAppointment } from "@/lib/api/appointments";
import { offerWord } from "@/lib/coupons";
import { APPT_STATUS, capital, dayShort, istParts, minutesText, patientText, timeText, whenText, WORDS } from "@/lib/appointments";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";

const HOUR = 3_600_000;

function Arrival({ item, onChanged }: { item: DeskAppointment; onChanged: (next: DeskAppointment) => void }) {
  const [busy, setBusy] = useState<"arrived" | "no_show" | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const now = Date.now();
  const start = Date.parse(item.startAt);
  const until = Date.parse(item.endAt) + 24 * HOUR;
  const booked = item.status === "confirmed";
  const canArrive = booked && item.arrival !== "arrived" && now >= start - HOUR / 2 && now <= until;
  const canNoShow = booked && item.arrival !== "no_show" && now >= start && now <= until;

  const mark = async (status: "arrived" | "no_show") => {
    setBusy(status);
    setFailure(null);
    try {
      onChanged(await markArrival(item.module, item.id, status, key.keyFor(status)));
      key.settle();
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      {(canArrive || canNoShow) && (
        <div className={order.actions}>
          {canArrive && (
            <Button variant="secondary" loading={busy === "arrived"} disabled={!!busy} onClick={() => void mark("arrived")}>
              Arrived
            </Button>
          )}
          {canNoShow && (
            <Button variant="ghost" loading={busy === "no_show"} disabled={!!busy} onClick={() => void mark("no_show")}>
              Didn’t turn up
            </Button>
          )}
        </div>
      )}
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      {booked && <p className={order.faint}>Mark arrival from 30 minutes before the appointment, and a no-show once it starts, up to a day after.</p>}
    </>
  );
}

function AppointmentView({
  module,
  item,
  onChanged,
  cancelFirst,
}: {
  module: ApptModule;
  item: DeskAppointment;
  onChanged: (next: DeskAppointment) => void;
  cancelFirst: boolean;
}) {
  const words = WORDS[module];
  const { place, can } = useApptDesk(module, item.place.id);
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const status = APPT_STATUS[item.status];
  const mayCancel = item.canCancel && item.status === "confirmed" && can("cancel");
  const cancelledBy =
    item.cancelledBy === "customer" ? `Cancelled by the ${words.customer}` : item.cancelledBy === "ruxstar" ? "Cancelled by Ruxstar" : `Cancelled by the ${words.place}`;

  useEffect(() => {
    if (cancelFirst && mayCancel) setConfirming(true);
  }, [cancelFirst, mayCancel]);

  const cancel = async () => {
    const why = reason.trim();
    setBusy(true);
    setFailure(null);
    try {
      onChanged(await deskCancel(module, item.id, why, key.keyFor(why)));
      key.settle();
      setConfirming(false);
      setReason("");
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={order.page}>
      <Back href={`/desk/${module}/${item.place.id}/bookings`}>Appointments</Back>
      <div className={order.titleRow}>
        <div>
          <h1 className={order.title}>{item.customer.name}</h1>
          <p className={order.small}>{`${item.place.name} · ${item.anyStaff ? `${item.staff.name} (any ${words.staff})` : item.staff.name}`}</p>
          <p className={order.small}>{whenText(item.startAt, item.endAt)}</p>
          {item.movedFrom && <p className={order.small}>{`The ${WORDS[module].customer} changed the time. It was ${dayShort(istParts(item.movedFrom).day)}, ${timeText(item.movedFrom)}.`}</p>}
        </div>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>

      {item.customer.phone && (
        <ButtonLink href={`tel:${item.customer.phone}`} variant="secondary" icon={<Icon name="phone" size={16} />}>
          {`Call ${item.customer.phone}`}
        </ButtonLink>
      )}
      {item.status === "awaiting_payment" && (
        <div className={order.news}>
          <strong>Not paid yet</strong>
          <p className={order.small}>{`The time is held while the ${words.customer} pays. It frees up if the payment doesn’t come through.`}</p>
        </div>
      )}
      {item.status === "cancelled" && (
        <p className={order.small}>{item.refund && item.refund.amount > 0 ? `${cancelledBy} · ${money(item.refund.amount)} refunded` : cancelledBy}</p>
      )}
      {item.status === "cancelled" && item.reason && <p className={order.small}>{item.reason}</p>}
      {item.refunds.map((r, i) => (
        <div key={i} className={order.news}>
          <p className={order.small}>{r.status === "done" ? `${money(r.amount)} refunded to the ${words.customer}.` : `Refunding ${money(r.amount)} to the ${words.customer}…`}</p>
        </div>
      ))}

      {item.patient && (
        <section className={order.section}>
          <h2 className={order.overline}>Patient</h2>
          <p>{item.patient.forSelf ? patientText(item.patient) : `${patientText(item.patient)} · booked by ${item.customer.name}`}</p>
          {item.patient.reason && <p className={order.small}>{item.patient.reason}</p>}
        </section>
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
        {item.note && <p className={order.small}>{`Note: ${item.note}`}</p>}
      </section>

      {can("arrivals") && (
        <section className={order.section}>
          <h2 className={order.overline}>{item.arrival === "arrived" ? "Arrived" : item.arrival === "no_show" ? "Didn’t turn up" : "Arrival"}</h2>
          <Arrival item={item} onChanged={onChanged} />
        </section>
      )}

      <div className={order.panel}>
        <span className={order.faint}>{`Appointment #${item.orderNo}`}</span>
        <span>{`${money(item.price.total)} paid${item.price.platformFee ? `, including Ruxstar’s ${money(item.price.platformFee)} fee` : ""}`}</span>
        {item.price.discount > 0 && (
          <span className={order.small}>{`${money(item.price.discount)} off${item.coupon ? ` with ${item.coupon.code} · ${offerWord(item.coupon.fundedBy, module)}` : ""}`}</span>
        )}
        {place?.owner && <span className={order.small}>{`Your share: ${money(item.vendorShare)}`}</span>}
      </div>
      <div className={events.factRow}>
        <Icon name="shield" size={18} />
        <span>{`${capital(words.customer)}’s rule: ${item.refundRule} If you cancel, they get everything back.`}</span>
      </div>

      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}

      {mayCancel &&
        (confirming ? (
          <div className={order.news}>
            <strong>Cancel this appointment?</strong>
            <p className={order.small}>{`${money(item.price.total)} goes back to the ${words.customer}, platform fee included. The time opens up for others.`}</p>
            <TextArea
              label={`Tell the ${words.customer} why`}
              value={reason}
              onChange={setReason}
              max={300}
              placeholder={module === "clinic" ? "Like “The doctor is called away to an emergency”" : "Like “Our stylist is unwell today”"}
            />
            <div className={order.actions}>
              <Button variant="danger" loading={busy} disabled={reason.trim().length < 5} onClick={() => void cancel()}>
                Cancel with full refund
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" className={events.textLink} data-danger onClick={() => setConfirming(true)}>
            Cancel with a full refund
          </button>
        ))}
      {item.canCancel && item.status === "confirmed" && place && !can("cancel") && <p className={order.faint}>You can’t cancel appointments here. Ask the owner to allow it.</p>}

      <Link className={order.small} href={`/desk/${module}/${item.place.id}?date=${istParts(item.startAt).day}`}>
        See it on the board
      </Link>
    </div>
  );
}

/** One appointment for the place's owner and staff: the customer, the patient at a clinic, arrival, money and cancelling with a full refund. */
export function ApptDeskScreen({ module, id, cancel }: { module: ApptModule; id: string; cancel: boolean }) {
  const { data, error, reload, setData } = useLoad(() => deskAppointment(module, id), `${module}:${id}`);

  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [reload]);

  if (data) return <AppointmentView module={module} item={data} onChanged={setData} cancelFirst={cancel} />;
  if (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
      return (
        <Empty title="Appointment not found">
          <p>{`It may be at a ${WORDS[module].place} you don’t run.`}</p>
          <ButtonLink href={`/desk/${module}`} variant="secondary">
            {capital(WORDS[module].places)}
          </ButtonLink>
        </Empty>
      );
    }
    return <Failed error={error} onRetry={reload} />;
  }
  return <Loading rows={4} />;
}
