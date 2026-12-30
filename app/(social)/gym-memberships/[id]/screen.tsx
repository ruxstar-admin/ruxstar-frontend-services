"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Input, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { InvoiceLinks } from "@/components/invoices/InvoiceLinks";
import { PassCard } from "@/components/gym/PassCard";
import { TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { PriceLine } from "@/components/turf/booking";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { cancelMembership, freezeMembership, getMembership, gymRules, membershipCheckins, payMembership, unfreezeMembership, type Membership } from "@/lib/api/gym";
import { money } from "@/lib/api/shops";
import { offerWord } from "@/lib/coupons";
import { addDays, dayShort, daysLeftText, dayText, directionsUrl, gymHref, istToday, joinHref, offlineText, openFreeze, plural, STATE_LABEL, timeText } from "@/lib/gym";
import { MemberTrainerSection } from "@/components/gym/TrainerPicker";
import { setMyTrainer } from "@/lib/api/gym";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";
import { PendingPayment } from "@/components/shop/PendingPayment";

/** While it waits for payment, each look also asks Cashfree whether it was paid. */
const POLL_MS = 8000;
const REASON_MAX = 300;

/** Its own chunk: only memberships that can have a review download it. */
const Rate = dynamic(() => import("@/components/reviews/Reviews").then((m) => m.Rate));

function cancelledLine(item: Membership): string {
  const by = item.cancelledBy === "gym" ? "Cancelled by the gym" : item.cancelledBy === "ruxstar" ? "Cancelled by Ruxstar" : "Cancelled";
  return item.refund && item.refund.amount > 0 ? `${by} · ${money(item.refund.amount)} back` : by;
}

/** Days in a row from a day at least `freezeLeadDays` ahead, up to the freeze days left. */
function FreezeBox({ item, leadDays, onChanged, onClose }: { item: Membership; leadDays: number; onChanged: (next: Membership) => void; onClose: () => void }) {
  const fromId = useId();
  const [today] = useState(() => istToday());
  const lead = addDays(today, leadDays);
  const earliest = lead > item.startDate ? lead : item.startDate;
  const [from, setFrom] = useState(earliest);
  const [daysText, setDaysText] = useState(String(Math.min(7, item.freezeDaysLeft)));
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useRef<{ sig: string; key: string } | null>(null);
  const days = Number(daysText);
  const fromProblem = !/^\d{4}-\d{2}-\d{2}$/.test(from) || from < earliest ? `From ${dayShort(earliest)}` : from > item.endDate ? `Before ${dayShort(item.endDate)}, when it ends` : null;
  const daysProblem = !Number.isInteger(days) || days < 1 || days > item.freezeDaysLeft ? `1 to ${item.freezeDaysLeft}` : null;

  const freeze = async () => {
    if (fromProblem || daysProblem) return;
    setBusy(true);
    setFailure(null);
    const sig = `${from}:${days}`;
    if (key.current?.sig !== sig) key.current = { sig, key: newIdempotencyKey() };
    try {
      onChanged(await freezeMembership(item.id, { from, days }, key.current.key));
      key.current = null;
    } catch (err) {
      setFailure(formError(err).message);
      if (!keepIdempotencyKey(err)) key.current = null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={order.news}>
      <strong>Freeze your membership</strong>
      <p className={order.small}>{`You can’t check in while it’s frozen, and the end moves back by as many days. ${plural(item.freezeDaysLeft, "freeze day")} left on this plan.`}</p>
      <div className={shop.filter}>
        <label className={shop.filterLabel} htmlFor={fromId}>
          From
        </label>
        <input id={fromId} className={shop.filterControl} data-set type="date" min={earliest} max={item.endDate} value={from} onChange={(e) => setFrom(e.target.value)} />
      </div>
      {fromProblem && <p className={order.error}>{fromProblem}</p>}
      <Input label="Days" inputMode="numeric" value={daysText} onChange={(e) => setDaysText(e.target.value.replace(/\D/g, "").slice(0, 3))} error={daysProblem ?? undefined} />
      {!fromProblem && !daysProblem && (
        <p className={order.faint}>{`Frozen ${dayShort(from)} to ${dayShort(addDays(from, days - 1))}. It would then end on ${dayShort(addDays(item.endDate, days))}.`}</p>
      )}
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <div className={order.actions}>
        <Button loading={busy} disabled={!!fromProblem || !!daysProblem} onClick={() => void freeze()}>
          Freeze
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Not now
        </Button>
      </div>
    </div>
  );
}

function Checkins({ id }: { id: string }) {
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => membershipCheckins(id, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
  if (loading) return <Skeleton height={56} radius={16} />;
  if (error && !items.length) {
    return (
      <div>
        <Button variant="ghost" icon={<Icon name="refresh" size={16} />} onClick={reload}>
          Couldn’t load your check-ins. Try again
        </Button>
      </div>
    );
  }
  if (!items.length) return <p className={order.small}>No check-ins yet.</p>;
  return (
    <>
      <div className={order.rows}>
        {items.map((c) => (
          <div key={c.id} className={order.row}>
            <span className={order.rowText}>
              <span className={order.rowTitle}>{dayShort(c.day)}</span>
              <span className={order.faint}>{`${timeText(c.at)} · ${c.method === "pass" ? "Pass scanned" : "Checked in at the desk"}`}</span>
            </span>
          </div>
        ))}
      </div>
      {hasMore && <div ref={sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={56} radius={16} />}
    </>
  );
}

function MembershipView({ item, fresh, leadDays, onChanged, reload }: { item: Membership; fresh: boolean; leadDays: number; onChanged: (next: Membership) => void; reload: () => void }) {
  const [today] = useState(() => istToday());
  const [paying, setPaying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [freezing, setFreezing] = useState(false);
  const [busy, setBusy] = useState<"cancel" | "unfreeze" | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showVisits, setShowVisits] = useState(false);
  const cancelKey = useRef<string | null>(null);
  const unfreezeKey = useRef<string | null>(null);
  const state = STATE_LABEL[item.state];
  const unpaid = item.status === "awaiting_payment";
  const confirmed = item.status === "confirmed";
  const running = confirmed && (item.state === "active" || item.state === "frozen");
  const open = confirmed ? openFreeze(item, today) : null;
  const left = daysLeftText(item, today);
  const dates = item.startDate === item.endDate ? dayShort(item.startDate) : `${dayShort(item.startDate)} to ${dayShort(item.endDate)}`;
  const renewFrom = item.endDate >= today ? addDays(item.endDate, 1) : undefined;
  const canRenew = confirmed && !item.gym.suspended && item.state !== "upcoming" && item.plan.kind !== "trial";

  const pay = async () => {
    setPaying(true);
    setError(null);
    try {
      const { checkoutUrl } = await payMembership(item.id, `${window.location.origin}/gym-memberships`);
      window.location.assign(checkoutUrl);
    } catch (err) {
      setError(formError(err).message);
      setPaying(false);
    }
  };

  const reasonText = reason.trim();
  const reasonProblem = reasonText && reasonText.length < 2 ? "Say a little more, or leave it empty." : null;

  const cancel = async () => {
    if (reasonProblem) return;
    setBusy("cancel");
    setError(null);
    cancelKey.current ??= newIdempotencyKey();
    try {
      onChanged(await cancelMembership(item.id, reasonText || undefined, cancelKey.current));
      setConfirming(false);
      cancelKey.current = null;
    } catch (err) {
      setError(formError(err).message);
      if (!keepIdempotencyKey(err)) cancelKey.current = null;
    } finally {
      setBusy(null);
    }
  };

  const unfreeze = async () => {
    setBusy("unfreeze");
    setError(null);
    unfreezeKey.current ??= newIdempotencyKey();
    try {
      onChanged(await unfreezeMembership(item.id, unfreezeKey.current));
      unfreezeKey.current = null;
    } catch (err) {
      setError(formError(err).message);
      if (!keepIdempotencyKey(err)) unfreezeKey.current = null;
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={order.page}>
      {fresh && confirmed && (
        <div className={events.wait} data-offered role="status">
          <strong>{`You’re a member at ${item.gym.name}!`}</strong>
          <p className={order.small}>
            {item.state === "upcoming" ? `It starts on ${dayShort(item.startDate)}. Open this page at the desk to show your pass.` : "Open this page at the desk and show your pass."}
          </p>
        </div>
      )}

      <div className={order.titleRow}>
        <div className={shop.head}>
          <h1 className={order.title}>
            <Link href={gymHref(item.gym.id)} className={events.titleLink}>
              {item.gym.name}
            </Link>
          </h1>
          <p className={order.small}>{`${item.plan.label} · ${dates}`}</p>
          {left && <p className={order.small}>{left}</p>}
          <p className={order.small}>{`${item.gym.address}, ${item.gym.city}`}</p>
        </div>
        <Tag tone={state.tone}>{state.label}</Tag>
      </div>

      {unpaid && !item.paymentPending && item.payBy && (
        <div className={order.news}>
          <strong>Not paid yet</strong>
          <p className={order.small}>{`Pay by ${timeText(item.payBy)} or it’s dropped.`}</p>
        </div>
      )}
      {item.gym.suspended && (
        <div className={order.news}>
          <strong>Gym suspended</strong>
          <p className={order.small}>Ruxstar suspended this gym. Memberships that hadn’t started were cancelled and refunded in full; running ones carry on.</p>
        </div>
      )}
      {item.status === "cancelled" && (
        <p className={order.small}>
          {cancelledLine(item)}
          {item.reason ? ` · ${item.reason}` : ""}
        </p>
      )}
      {item.refunds.map((r, i) => (
        <div key={i} className={order.news}>
          <p className={order.small}>{r.status === "done" ? `${money(r.amount)} refunded to how you paid. Banks take up to 7 days to show it.` : `Refunding ${money(r.amount)}…`}</p>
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
          {`Pay ${money(item.price.total)}`}
        </Button>
      )}

      {running && item.state === "active" && <PassCard id={item.id} gymName={item.gym.name} onCheckedIn={reload} />}

      {open && (
        <div className={order.news} role="status">
          <strong>{open.from <= today ? "Frozen" : "Freeze planned"}</strong>
          <p className={order.small}>
            {open.from <= today
              ? `Frozen until ${dayShort(open.to)}. Come back early and the days you don’t use go back to the plan.`
              : `Frozen ${dayShort(open.from)} to ${dayShort(open.to)}. The membership now ends on ${dayShort(item.endDate)}.`}
          </p>
          <div>
            <Button variant="secondary" loading={busy === "unfreeze"} onClick={() => void unfreeze()}>
              {open.from <= today ? "End the freeze today" : "Call off the freeze"}
            </Button>
          </div>
        </div>
      )}

      {confirmed && (
        <MemberTrainerSection gymId={item.gym.id} trainer={item.trainer ?? null} canSet={!!item.canSetTrainer} save={(pick, key) => setMyTrainer(item.id, pick, key)} onChanged={onChanged} />
      )}

      {confirmed && (
        <section className={order.section}>
          <h2 className={order.overline}>Your membership</h2>
          <dl className={order.prices}>
            <div className={order.priceRow}>
              <dt>Days checked in</dt>
              <dd>{item.visits}</dd>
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
          {item.freezes.length > 0 && (
            <ul className={order.rows}>
              {item.freezes.map((f, i) => (
                <li key={i} className={order.row}>
                  <span className={order.rowText}>
                    <span className={order.rowTitle}>{`Frozen ${dayShort(f.from)} to ${dayShort(f.to)}`}</span>
                    <span className={order.faint}>{f.endedEarly ? `${plural(f.days, "day")} used · ended early` : plural(f.days, "day")}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {item.canFreeze &&
            !open &&
            (freezing ? (
              <FreezeBox
                item={item}
                leadDays={leadDays}
                onClose={() => setFreezing(false)}
                onChanged={(next) => {
                  setFreezing(false);
                  onChanged(next);
                }}
              />
            ) : (
              <div>
                <Button variant="secondary" icon={<Icon name="pause" size={16} />} onClick={() => setFreezing(true)}>
                  Freeze
                </Button>
              </div>
            ))}
        </section>
      )}

      {confirmed && (
        <a
          className={events.textLink}
          href={directionsUrl({
            name: item.gym.name,
            address: item.gym.address,
            city: item.gym.city,
            point: item.gym.point,
          })}
          target="_blank"
          rel="noreferrer"
        >
          Get directions
        </a>
      )}

      {confirmed && (item.canReview || item.visits > 0) && (
        <Rate
          orderId={item.id}
          module="gym"
          open={!!item.canReview}
          until={item.reviewUntil ?? null}
          words={{
            ask: "Rate this gym",
            askLine: `How’s it going? Your review helps others choose ${item.gym.name}.`,
            writeTitle: `Rate ${item.gym.name}`,
            placeholder: "The equipment, the trainers, how clean and crowded it is",
          }}
        />
      )}

      <div className={order.panel}>
        <span className={order.faint}>{`Membership #${item.orderNo}`}</span>
        {item.offline ? (
          <span>{offlineText(item.offline)}</span>
        ) : (
          <dl className={order.prices}>
            <PriceLine label={item.plan.label} amount={item.price.items} />
            {item.price.discount > 0 && <PriceLine label={item.coupon ? `Coupon ${item.coupon.code} · ${offerWord(item.coupon.fundedBy, "gym")}` : "Discount"} amount={item.price.discount} minus />}
            {item.price.platformFee > 0 && <PriceLine label="Platform fee" amount={item.price.platformFee} />}
            <PriceLine label={confirmed || item.status === "cancelled" ? "Paid" : "Total"} amount={item.price.total} strong />
          </dl>
        )}
        <span className={order.faint}>{`By ${item.business.name}`}</span>
      </div>

      {confirmed && item.visits > 0 && (
        <section className={order.section}>
          <h2 className={order.overline}>Check-ins</h2>
          {showVisits ? (
            <Checkins id={item.id} />
          ) : (
            <button type="button" className={events.textLink} onClick={() => setShowVisits(true)}>
              {`See all ${plural(item.visits, "check-in")}`}
            </button>
          )}
        </section>
      )}

      <InvoiceLinks refs={item.invoices} audience="customer" paymentOf={item.id} />

      {canRenew && (
        <ButtonLink href={joinHref(item.gym.id, item.plan.kind, renewFrom)} variant="secondary" icon={<Icon name="refresh" size={16} />}>
          {renewFrom ? `Renew from ${dayShort(renewFrom)}` : "Join again"}
        </ButtonLink>
      )}
      {confirmed && item.plan.kind === "trial" && !item.gym.suspended && (
        <ButtonLink href={gymHref(item.gym.id)} variant="secondary">
          See the plans
        </ButtonLink>
      )}

      {item.canCancel &&
        (confirming ? (
          <div className={order.news}>
            <strong>Cancel this membership?</strong>
            <p className={order.small}>
              {unpaid
                ? "Nothing has been paid; it’s simply dropped."
                : item.offline
                  ? "You paid at the gym, so ask them about any money back."
                  : item.refundIfCancelled && item.refundIfCancelled > 0
                    ? `${money(item.refundIfCancelled)} goes back to how you paid: everything but the platform fee.`
                    : "Nothing comes back for it."}
            </p>
            {!unpaid && <TextArea label="Why (optional)" value={reason} onChange={setReason} max={REASON_MAX} placeholder="The gym sees this" error={reasonProblem ?? undefined} />}
            <div className={order.actions}>
              <Button variant="danger" loading={busy === "cancel"} onClick={() => void cancel()}>
                Cancel membership
              </Button>
              <Button variant="ghost" disabled={busy === "cancel"} onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" className={events.textLink} data-danger onClick={() => setConfirming(true)}>
            {confirmed && item.refundIfCancelled ? `Cancel and get ${money(item.refundIfCancelled)} back` : "Cancel"}
          </button>
        ))}
      {running && !item.canCancel && <p className={order.faint}>It has started, so it can’t be cancelled. Plans with freeze days can be paused instead.</p>}
    </div>
  );
}

/** One membership: dates and days left, today's pass, freezes, check-ins, paying, cancelling with its refund, invoices, the review and renewing. */
export function GymMembershipScreen({ id, fresh }: { id: string; fresh: boolean }) {
  const onSignedOut = useOnSignedOut();
  const rules = useLoad(() => gymRules(), "gym");
  const [item, setItem] = useState<Membership | null>(null);
  const [error, setError] = useState<unknown>(null);
  const waiting = item?.status === "awaiting_payment";

  const load = useCallback(
    () =>
      getMembership(id).then(
        (m) => {
          setItem(m);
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

  if (item) return <MembershipView item={item} fresh={fresh} leadDays={rules.data?.freezeLeadDays ?? 1} onChanged={setItem} reload={() => void load()} />;
  if (error) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <Empty title={gone ? "Membership not found" : "Could not load this membership"}>
        <p>{formError(error).message}</p>
        {gone ? (
          <ButtonLink href="/gym-memberships" variant="secondary">
            Your gym memberships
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
