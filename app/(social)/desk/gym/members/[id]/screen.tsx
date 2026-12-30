"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink, Icon, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { useGymDesk } from "@/components/gym/desk";
import { MemberTrainerSection } from "@/components/gym/TrainerPicker";
import { PriceLine } from "@/components/turf/booking";
import { useActionKey } from "@/components/turf/desk";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { deskCancel, deskCheckIn, deskMembership, deskSetTrainer, type CheckinResult, type DeskMembership } from "@/lib/api/gym";
import { money } from "@/lib/api/shops";
import { offerWord } from "@/lib/coupons";
import { dayShort, daysLeftText, dayText, deskHref, istToday, offlineText, openFreeze, plural, SCAN_OUTCOME, STATE_LABEL, timeText } from "@/lib/gym";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";

function CancelBox({ item, onChanged, onClose }: { item: DeskMembership; onChanged: (next: DeskMembership) => void; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const why = reason.trim();

  const cancel = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const next = await deskCancel(item.id, why, key.keyFor(why));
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
      <strong>Cancel this membership?</strong>
      <p className={order.small}>
        {item.offline
          ? "They paid you at the gym, so any money is between you and them. Ruxstar refunds nothing."
          : `${money(item.price.total)} goes back to the member, platform fee included. It hasn’t started, so they lose nothing.`}
      </p>
      <TextArea label="Tell the member why" value={reason} onChange={setReason} max={300} placeholder="Like “The pool is closed for repairs that month”" />
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <div className={order.actions}>
        <Button variant="danger" loading={busy} disabled={why.length < 5} onClick={() => void cancel()}>
          {item.offline ? "Cancel membership" : "Cancel with full refund"}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Keep it
        </Button>
      </div>
    </div>
  );
}

function CheckInBox({ item, onDone }: { item: DeskMembership; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<CheckinResult | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();

  const checkIn = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const res = await deskCheckIn(item.id, key.keyFor(item.id));
      key.settle();
      setOutcome(res);
      if (res.result === "checked_in") onDone();
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  if (outcome) {
    const look = SCAN_OUTCOME[outcome.result];
    return (
      <div className={events.outcome} data-tone={look.tone} role="alert">
        <span className={events.outcomeTitle}>{look.title}</span>
        <span>{outcome.message}</span>
        <div>
          <Button variant="secondary" onClick={() => setOutcome(null)}>
            Done
          </Button>
        </div>
      </div>
    );
  }
  return (
    <>
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <div className={order.actions}>
        <Button icon={<Icon name="check" size={16} />} loading={busy} onClick={() => void checkIn()}>
          Check in without the pass
        </Button>
      </div>
    </>
  );
}

function MemberView({ item, onChanged, reload }: { item: DeskMembership; onChanged: (next: DeskMembership) => void; reload: () => void }) {
  const { gym, can } = useGymDesk(item.gym.id);
  const [today] = useState(() => istToday());
  const [cancelling, setCancelling] = useState(false);
  const state = STATE_LABEL[item.state];
  const left = daysLeftText(item, today);
  const freeze = openFreeze(item, today);
  const mayCancel = can("gym.cancel");
  const cancelledBy = item.cancelledBy === "customer" ? "Cancelled by the member" : item.cancelledBy === "ruxstar" ? "Cancelled by Ruxstar" : "Cancelled by the gym";
  const running = item.state === "active" || item.state === "upcoming" || item.state === "frozen";

  return (
    <div className={order.page}>
      <Back href={`/desk/gym/${item.gym.id}/members`}>Members</Back>
      <div className={order.titleRow}>
        <div>
          <h1 className={order.title}>{item.customer.name}</h1>
          <p className={order.small}>{`${item.gym.name} · ${item.plan.label}`}</p>
          <p className={order.small}>{[`${dayShort(item.startDate)} to ${dayShort(item.endDate)}`, left].filter(Boolean).join(" · ")}</p>
        </div>
        <Tag tone={state.tone}>{state.label}</Tag>
      </div>

      {item.customer.phone && (
        <ButtonLink href={`tel:${item.customer.phone}`} variant="secondary" icon={<Icon name="phone" size={16} />}>
          {`Call ${item.customer.phone}`}
        </ButtonLink>
      )}
      {item.state === "awaiting_payment" && (
        <div className={order.news}>
          <strong>Not paid yet</strong>
          <p className={order.small}>The member hasn’t finished paying. It becomes a membership when they do.</p>
        </div>
      )}
      {freeze && (
        <div className={order.news}>
          <strong>{freeze.from <= today ? "Frozen now" : "Freeze coming up"}</strong>
          <p className={order.small}>{`${dayShort(freeze.from)} to ${dayShort(freeze.to)}: ${plural(freeze.days, "day")}. The plan ends later by as much. They can’t check in while it’s frozen.`}</p>
        </div>
      )}
      {(item.state === "cancelled" || item.state === "refunded") && (
        <p className={order.small}>{item.refund && item.refund.amount > 0 ? `${cancelledBy} · ${money(item.refund.amount)} refunded` : cancelledBy}</p>
      )}
      {item.reason && (item.state === "cancelled" || item.state === "refunded") && <p className={order.small}>{item.reason}</p>}
      {item.refunds.map((r, i) => (
        <div key={i} className={order.news}>
          <p className={order.small}>{r.status === "done" ? `${money(r.amount)} refunded to the member.` : `Refunding ${money(r.amount)} to the member…`}</p>
        </div>
      ))}

      {item.status === "confirmed" && (
        <MemberTrainerSection
          desk
          gymId={item.gym.id}
          trainer={item.trainer ?? null}
          canSet={!!item.canSetTrainer && can("gym.checkin")}
          save={(pick, key) => deskSetTrainer(item.id, pick, key)}
          onChanged={onChanged}
        />
      )}

      <section className={order.section}>
        <h2 className={order.overline}>Visits</h2>
        <dl className={order.prices}>
          <div className={order.priceRow}>
            <dt>Check-ins</dt>
            <dd>{item.visits.toLocaleString("en-IN")}</dd>
          </div>
          {item.lastVisitAt && (
            <div className={order.priceRow}>
              <dt>Last visit</dt>
              <dd>{`${dayText(item.lastVisitAt)}, ${timeText(item.lastVisitAt)}`}</dd>
            </div>
          )}
          {item.plan.freezeDays > 0 && (
            <div className={order.priceRow}>
              <dt>Freeze days left</dt>
              <dd>{`${item.freezeDaysLeft} of ${item.plan.freezeDays}`}</dd>
            </div>
          )}
        </dl>
        {item.checkedInToday ? (
          <p className={order.small}>
            <Icon name="check" size={14} /> Checked in today
          </p>
        ) : (
          running && can("gym.checkin") && <CheckInBox key={item.id} item={item} onDone={reload} />
        )}
      </section>

      <div className={order.panel}>
        <span className={order.faint}>{`Membership #${item.orderNo}`}</span>
        {item.offline ? (
          <span>{offlineText(item.offline)}</span>
        ) : (
          <dl className={order.prices}>
            <PriceLine label={item.plan.label} amount={item.price.items} />
            {item.price.discount > 0 && <PriceLine label={item.coupon ? `Coupon ${item.coupon.code} · ${offerWord(item.coupon.fundedBy, "gym")}` : "Discount"} amount={item.price.discount} minus />}
            {item.price.platformFee > 0 && <PriceLine label="Ruxstar’s platform fee" amount={item.price.platformFee} />}
            <PriceLine label="Total" amount={item.price.total} strong />
          </dl>
        )}
        {gym?.owner && !item.offline && <span className={order.small}>{`Your share: ${money(item.vendorShare)}`}</span>}
      </div>

      {cancelling ? (
        <CancelBox
          item={item}
          onChanged={(next) => {
            setCancelling(false);
            onChanged(next);
          }}
          onClose={() => setCancelling(false)}
        />
      ) : (
        mayCancel &&
        item.canCancel && (
          <div className={order.actions}>
            <button type="button" className={events.textLink} data-danger onClick={() => setCancelling(true)}>
              {item.offline ? "Cancel membership" : "Cancel with a full refund"}
            </button>
          </div>
        )
      )}
      {item.canCancel && gym && !mayCancel && <p className={order.faint}>You can’t cancel memberships here. Ask the owner to allow it.</p>}
      {mayCancel && (item.state === "active" || item.state === "frozen") && (
        <p className={order.faint}>It has started, so it runs its course: only memberships that haven’t started can be cancelled.</p>
      )}

      <ButtonLink href={deskHref(item.gym.id)} variant="ghost" icon={<Icon name="arrow-left" size={16} />}>
        Back to the desk
      </ButtonLink>
    </div>
  );
}

/** One membership for the gym's owner and team: the member, their plan and visits, checking them in by hand, and cancelling. */
export function GymDeskMemberScreen({ id }: { id: string }) {
  const { data, error, reload, setData } = useLoad(() => deskMembership(id), id);

  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [reload]);

  if (data) return <MemberView item={data} onChanged={setData} reload={reload} />;
  if (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
      return (
        <Empty title="Membership not found">
          <p>It may be at a gym you don’t run, or you may not be allowed to see members.</p>
          <ButtonLink href="/desk/gym" variant="secondary">
            Gyms
          </ButtonLink>
        </Empty>
      );
    }
    return <Failed error={error} onRetry={reload} />;
  }
  return <Loading rows={4} />;
}
