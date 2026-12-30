"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Button, ButtonLink, Icon } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { CheckoutCoupons } from "@/components/coupons/CheckoutCoupons";
import { useOffers } from "@/components/coupons/use-offers";
import { useLoad } from "@/components/vendor/use-load";
import { PriceLine } from "@/components/turf/booking";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { getGym, gymRules, joinGym, joinOffers, type GymDetail, type GymRulesView, type PlanKind } from "@/lib/api/gym";
import { money } from "@/lib/api/shops";
import { addDays, dayShort, endDateOf, gymHref, istToday, joinHref, joinPrice, MAX_ORDER_TOTAL, planPriceText, plural } from "@/lib/gym";
import { pickOf, trainerDraftFor } from "@/lib/gym-trainer";
import { TrainerFields } from "./TrainerPicker";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";

function Joining({ gym, rules, initial, from }: { gym: GymDetail; rules: GymRulesView; initial?: PlanKind; from?: string }) {
  const router = useRouter();
  const me = useMe();
  const dateId = useId();
  const plans = gym.plans.filter((p) => p.enabled);
  const [today] = useState(() => istToday());
  const lastDay = addDays(today, gym.startAheadDays);
  const [kind, setKind] = useState<PlanKind>(() => plans.find((p) => p.kind === initial)?.kind ?? plans[0]!.kind);
  const plan = plans.find((p) => p.kind === kind)!;
  const [start, setStart] = useState(() => (from && from > today ? from : today));
  const [training, setTraining] = useState(() => trainerDraftFor(null));
  const [stage, setStage] = useState<"pick" | "pay">("pick");
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ sig: string; key: string } | null>(null);

  // Further ahead than the window only works to renew, from the day after a membership here ends; the API checks that.
  const startOk = /^\d{4}-\d{2}-\d{2}$/.test(start) && start >= today;
  const renewing = startOk && start > lastDay;
  const free = plan.price === 0;
  const end = endDateOf(plan, start);
  const sig = JSON.stringify({ kind, start });
  const coupon = useOffers((code) => joinOffers(gym.id, { plan: kind, ...(code ? { code } : {}) }), stage === "pay" && !free ? sig : null);
  const discount = Math.min(coupon.discount, plan.price);
  const price = joinPrice(plan.price, stage === "pay" ? discount : 0, gym.platformFee);
  const tooBig = price.total > MAX_ORDER_TOTAL;

  const trainer = training.trainerId ? pickOf(training, gym.trainers, gym.hours) : null;
  const trainerOk = !training.trainerId || !!trainer;

  const pickPlan = (next: PlanKind) => {
    setKind(next);
    setStage("pick");
    setFailure(null);
  };

  const toPay = () => {
    if (!me) {
      router.push(`/signin?next=${encodeURIComponent(joinHref(gym.id, kind, start))}`);
      return;
    }
    setStage("pay");
    setFailure(null);
    window.scrollTo({ top: 0 });
  };

  const join = async () => {
    setBusy(true);
    setFailure(null);
    const body = {
      plan: kind,
      startDate: start,
      ...(trainer ? { trainer } : {}),
      ...(discount && coupon.applied ? { coupon: coupon.applied.code } : {}),
      returnTo: `${window.location.origin}/gym-memberships`,
    };
    const bodySig = JSON.stringify({ id: gym.id, body });
    if (attempt.current?.sig !== bodySig) attempt.current = { sig: bodySig, key: newIdempotencyKey() };
    try {
      const joined = await joinGym(gym.id, body, attempt.current.key);
      if (joined.checkoutUrl) window.location.assign(joined.checkoutUrl);
      else router.replace(`/gym-memberships/${joined.membership.id}?fresh=1`);
    } catch (err) {
      setFailure(formError(err).message);
      // A join that timed out may have been placed; the same key returns it instead of making a second.
      if (!keepIdempotencyKey(err)) attempt.current = null;
      setBusy(false);
    }
  };

  return (
    <div className={order.page}>
      <div className={shop.head}>
        <h1 className={order.title}>{`Join ${gym.name}`}</h1>
        <p className={order.small}>{`${gym.venue.address}, ${gym.venue.city}`}</p>
      </div>

      {stage === "pick" ? (
        <>
          <section className={order.section} aria-labelledby="plan-title">
            <h2 id="plan-title" className={order.overline}>
              Plan
            </h2>
            <div className={shop.chips} role="radiogroup" aria-label="Plan">
              {plans.map((p) => (
                <button key={p.kind} type="button" role="radio" className={shop.subChip} aria-checked={p.kind === kind} onClick={() => pickPlan(p.kind)}>
                  {`${p.label} · ${p.price ? money(p.price) : "Free"}`}
                </button>
              ))}
            </div>
            <div className={order.panel}>
              <strong>{plan.label}</strong>
              <span className={order.small}>{planPriceText(plan)}</span>
              {plan.freezeDays > 0 && <span className={order.faint}>{`You can freeze it for up to ${plural(plan.freezeDays, "day")} in all, and the end moves back as many.`}</span>}
              {plan.kind === "trial" && <span className={order.faint}>One trial per member at each gym.</span>}
            </div>
          </section>

          <section className={order.section} aria-labelledby="start-title">
            <h2 id="start-title" className={order.overline}>
              Start date
            </h2>
            <div className={shop.filter}>
              <label className={shop.filterLabel} htmlFor={dateId}>
                Starts on
              </label>
              <input
                id={dateId}
                className={shop.filterControl}
                data-set
                type="date"
                min={today}
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  setFailure(null);
                }}
              />
            </div>
            {startOk ? (
              <p className={order.small}>{start === end ? `For ${dayShort(start)}` : `${dayShort(start)} to ${dayShort(end)}`}</p>
            ) : (
              <p className={order.error} role="alert">
                Pick today or a later day.
              </p>
            )}
            <p className={order.faint}>
              {renewing
                ? `That’s more than ${plural(gym.startAheadDays, "day")} ahead, which only works to renew: the day after your current plan here ends.`
                : gym.startAheadDays
                  ? `Start any day up to ${dayShort(lastDay)}. Renewing? Start the day after your current plan ends.`
                  : "Renewing? Start the day after your current plan ends."}
            </p>
          </section>

          {gym.trainers.length > 0 && (
            <section className={order.section}>
              <h2 className={order.overline}>Trainer (optional)</h2>
              <TrainerFields gym={gym} draft={training} onChange={setTraining} none />
              <p className={order.faint}>{trainerOk ? "You or the gym can change this later." : "Pick your days and a time to go on."}</p>
            </section>
          )}
        </>
      ) : (
        <>
          <button type="button" className={events.textLink} onClick={() => setStage("pick")}>
            ‹ Change the plan or date
          </button>
          {!free && (
            <section className={order.section}>
              <h2 className={order.overline}>Coupon</h2>
              <CheckoutCoupons
                offers={coupon.offers}
                applied={coupon.applied}
                discount={discount}
                problem={coupon.problem}
                busy={coupon.busy}
                module="gym"
                onApply={(code) => void coupon.apply(code)}
                onRemove={coupon.remove}
              />
            </section>
          )}
        </>
      )}

      {startOk && (
        <div className={order.panel}>
          <strong>{`${plan.label} · ${start === end ? dayShort(start) : `${dayShort(start)} to ${dayShort(end)}`}`}</strong>
          <dl className={order.prices}>
            <PriceLine label={plan.label} amount={price.items} />
            {price.discount > 0 && coupon.applied && <PriceLine label={`Coupon ${coupon.applied.code}`} amount={price.discount} minus />}
            {price.platformFee > 0 && <PriceLine label="Platform fee" amount={price.platformFee} />}
            <PriceLine label="Total, paid now" amount={price.total} strong />
          </dl>
        </div>
      )}

      {stage === "pay" && (
        <>
          <div className={events.factRow}>
            <Icon name="shield" size={18} />
            <span>
              {free
                ? "Free. It’s yours as soon as you confirm."
                : `Cancel before ${dayShort(start)} and you get back everything but the platform fee. Once it has started, it can’t be cancelled.`}
            </span>
          </div>
          {!free && <p className={order.faint}>{`You’ll pay on Cashfree’s secure page. Your membership is held for ${rules.holdMinutes} minutes while you pay. A GST invoice comes with the payment.`}</p>}
        </>
      )}

      {tooBig && (
        <p className={order.error} role="alert">
          Payments over ₹5,00,000 can’t be made online.
        </p>
      )}
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}

      <div className={shop.orderBar}>
        <span className={shop.orderText}>
          <strong>{price.total ? `${money(price.total)} now` : "Free"}</strong>
          <span className={order.faint}>{startOk ? `From ${dayShort(start)}` : gym.city}</span>
        </span>
        {stage === "pick" ? (
          <Button disabled={!startOk || !trainerOk || tooBig} onClick={toPay}>
            Continue
          </Button>
        ) : (
          <Button loading={busy} disabled={coupon.pricing || !startOk || tooBig} onClick={() => void join()}>
            {coupon.pricing ? "Working out the price…" : free ? "Start my trial" : `Pay ${money(price.total)}`}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Joining a gym: a plan and a start date, then the coupon and Cashfree. A free trial is confirmed without paying. */
export function JoinScreen({ id, plan, start }: { id: string; plan?: PlanKind; start?: string }) {
  const gym = useLoad(() => getGym(id), id);
  const rules = useLoad(() => gymRules(), "gym");
  const error = gym.error ?? rules.error;
  if (gym.data && rules.data) {
    const g = gym.data;
    if (g.status !== "live" || !g.canJoin || !g.plans.some((p) => p.enabled)) {
      return (
        <Empty title={g.whyNot ?? "This gym isn’t taking members right now."}>
          <p>Check the gym’s page for its plans and prices.</p>
          <ButtonLink href={gymHref(id)} variant="secondary">
            Back to the gym
          </ButtonLink>
        </Empty>
      );
    }
    return <Joining gym={g} rules={rules.data} initial={plan} from={start} />;
  }
  if (error) {
    return (
      <Empty title={error instanceof ApiError && error.status === 404 ? "Gym not found" : "Could not load this gym"}>
        <p>{formError(error).message}</p>
        <Button
          variant="secondary"
          icon={<Icon name="refresh" size={16} />}
          onClick={() => {
            gym.reload();
            rules.reload();
          }}
        >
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
