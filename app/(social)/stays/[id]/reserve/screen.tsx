"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { CheckoutCoupons } from "@/components/coupons/CheckoutCoupons";
import { useOffers } from "@/components/coupons/use-offers";
import { useLoad } from "@/components/vendor/use-load";
import { BedDots, DotLegend, OwnerDues, PriceLine, Stepper } from "@/components/stays/pieces";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { getKyc } from "@/lib/api/kyc";
import { money } from "@/lib/api/shops";
import {
  availability,
  getProperty,
  reserveBeds,
  staysRules,
  stayOffers,
  type AvailabilityRoom,
  type PropertyDetail,
  type RoomPick as RoomAsk,
  type RoomView,
  type StaysRulesView,
  type StayUnit,
} from "@/lib/api/stays";
import { addDays, dayShort, FEATURE_LABEL, istToday, perText, plural, pricesText, ROOM_KIND_LABEL, roomText, unitsText } from "@/lib/stays";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";
import styles from "@/components/stays/stays.module.css";

export interface ReservePick {
  room?: string;
  bed?: string;
  whole: boolean;
  /** Everything picked, to bring back after signing in. */
  picks?: string;
  from?: string;
  stay?: StayUnit;
  n?: number;
}

/** Beds one reservation can take. */
const MAX_BEDS = 20;

/** What's picked in one room: some beds, or all of it. A private room is always whole. */
interface Choice {
  roomId: string;
  bedIds: string[];
  whole: boolean;
}

/** What's picked in a room, if it's still free for these dates, with its price for the stay. */
function priced(choice: Choice, rooms: AvailabilityRoom[]) {
  const room = rooms.find((r) => r.id === choice.roomId);
  if (!room || room.status !== "live") return null;
  const whole = room.kind === "private" || choice.whole;
  if (whole) return room.roomTotal !== null ? { room, whole, beds: room.beds, items: room.roomTotal } : null;
  const beds = room.beds.filter((b) => choice.bedIds.includes(b.id) && b.state === "free");
  return beds.length === choice.bedIds.length && room.bedTotal !== null ? { room, whole, beds, items: room.bedTotal * beds.length } : null;
}

const picksText = (choices: Choice[]) => choices.map((c) => [c.roomId, ...(c.whole ? ["all"] : c.bedIds)].join("-")).join("_");
function choicesOf(pick: ReservePick, property: PropertyDetail): Choice[] {
  if (pick.picks)
    return pick.picks.split("_").map((p) => {
      const [roomId, ...beds] = p.split("-");
      return beds.includes("all") ? { roomId: roomId!, bedIds: [], whole: true } : { roomId: roomId!, bedIds: beds, whole: false };
    });
  if (pick.room && (pick.bed || pick.whole)) return [{ roomId: pick.room, bedIds: pick.bed && !pick.whole ? [pick.bed] : [], whole: pick.whole }];
  // A link to a private room picks it.
  return pick.room && property.rooms.some((r) => r.id === pick.room && r.kind === "private") ? [{ roomId: pick.room, bedIds: [], whole: true }] : [];
}

function RoomPick({
  room,
  view,
  live,
  choice,
  onChoose,
}: {
  room: AvailabilityRoom;
  view: RoomView | undefined;
  live: boolean;
  choice: Choice | undefined;
  /** Null: nothing in this room. */
  onChoose: (c: Choice | null) => void;
}) {
  const mine = !!choice;
  const toggleBed = (bedId: string) => {
    const had = choice && !choice.whole ? choice.bedIds : [];
    const bedIds = had.includes(bedId) ? had.filter((b) => b !== bedId) : [...had, bedId];
    onChoose(bedIds.length ? { roomId: room.id, bedIds, whole: false } : null);
  };
  const paused = room.status === "paused";
  const free = room.beds.filter((b) => b.state === "free").length;
  const wholeOk = room.roomTotal !== null;
  return (
    <li id={`room-${room.id}`} className={styles.room} data-paused={paused || undefined} data-picked={mine || undefined}>
      <div className={styles.roomHead}>
        <span className={styles.roomName}>{room.name}</span>
        <Tag>{room.kind === "shared" ? `Shared · ${plural(room.beds.length, "bed")}` : ROOM_KIND_LABEL.private}</Tag>
      </div>
      {view && <span className={styles.roomPrice}>{`${pricesText(view.prices)} ${perText(room.kind)}`}</span>}
      {view && view.features.length > 0 && <span className={order.small}>{view.features.map((f) => FEATURE_LABEL[f]).join(" · ")}</span>}
      {room.kind === "shared" ? (
        <>
          <BedDots
            beds={room.beds}
            room={room.name}
            picked={choice && !choice.whole ? choice.bedIds : undefined}
            onPick={live && room.bedTotal !== null ? toggleBed : undefined}
          />
          <span className={order.small}>
            {paused
              ? "Full right now"
              : room.bedTotal === null
                ? free === 0
                  ? "No beds free for these dates"
                  : "Not let this way. Try the other stay type."
                : `${free} free · ${money(room.bedTotal)} a bed for this stay`}
          </span>
          {view?.wholeRoom && (
            <div>
              <button
                type="button"
                className={styles.whole}
                aria-pressed={!!choice?.whole}
                disabled={!live || !wholeOk}
                onClick={() => onChoose(choice?.whole ? null : { roomId: room.id, bedIds: [], whole: true })}
              >
                <Icon name="home" size={16} />
                {wholeOk ? `Whole room · ${money(room.roomTotal!)}` : "Whole room not free"}
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <BedDots beds={room.beds} room={room.name} />
          <div>
            <button
              type="button"
              className={styles.whole}
              aria-pressed={mine}
              disabled={!live || !wholeOk}
              onClick={() => onChoose(mine ? null : { roomId: room.id, bedIds: [], whole: true })}
            >
              <Icon name={mine ? "check" : "home"} size={16} />
              {paused ? "Full right now" : wholeOk ? `This room · ${money(room.roomTotal!)}` : "Not free for these dates"}
            </button>
          </div>
        </>
      )}
    </li>
  );
}

function Reserve({ property, rules, pick }: { property: PropertyDetail; rules: StaysRulesView; pick: ReservePick }) {
  const router = useRouter();
  const me = useMe();
  const [today] = useState(() => istToday());
  const lastDay = addDays(today, rules.bookAheadDays);
  const units = property.units.length ? property.units : (["month"] as StayUnit[]);
  const usual: StayUnit = property.kind === "hostel" ? "night" : "month";
  const [unit, setUnit] = useState<StayUnit>(() => (pick.stay && units.includes(pick.stay) ? pick.stay : units.includes(usual) ? usual : units[0]!));
  const [moveIn, setMoveIn] = useState(() => (pick.from && pick.from >= today && pick.from <= lastDay ? pick.from : today));
  const maxN = unit === "month" ? rules.maxMonths : rules.maxNights;
  const [count, setCount] = useState(() => Math.min(pick.n ?? 1, maxN));
  const n = Math.min(Math.max(count, 1), maxN);
  const [choices, setChoices] = useState<Choice[]>(() => choicesOf(pick, property));
  const [stage, setStage] = useState<"pick" | "pay">("pick");
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [kycOk, setKycOk] = useState<boolean | null>(null);
  const attempt = useRef<{ sig: string; key: string } | null>(null);
  const opening = useRef(pick.room ?? null);

  const sig = `${unit}|${moveIn}|${n}`;
  const free = useLoad(
    () => availability(property.id, { moveIn, stay: unit, ...(unit === "month" ? { months: n } : { nights: n }) }).then((a) => ({ sig, a })),
    sig,
  );
  const current = free.data?.sig === sig ? free.data.a : null;
  const checked = current ? choices.map((c) => ({ choice: c, got: priced(c, current.rooms) })) : [];
  const picks = checked.flatMap(({ got }) => (got ? [got] : []));
  const gone = checked.filter(({ got }) => !got).map(({ choice }) => {
    const room = current!.rooms.find((r) => r.id === choice.roomId);
    const taken = room?.beds.filter((b) => choice.bedIds.includes(b.id) && b.state !== "free").map((b) => b.label) ?? [];
    return room ? (taken.length ? `${room.name} bed ${taken.join(", ")}` : room.name) : "A room";
  });
  const bedCount = picks.reduce((s, p) => s + p.beds.length, 0);
  const tooMany = bedCount > MAX_BEDS;
  const ready = picks.length > 0 && !gone.length && !tooMany;

  const reloadFree = free.reload;
  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && reloadFree();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [reloadFree]);

  // Scroll the room linked from the property page into view once its beds are drawn.
  useEffect(() => {
    if (!current || !opening.current) return;
    document.getElementById(`room-${opening.current}`)?.scrollIntoView({ block: "center" });
    opening.current = null;
  }, [current]);

  // Verification: the session says, and the KYC page is asked again whenever you come back to this tab.
  const approved = me ? me.kyc.base === "approved" : null;
  useEffect(() => {
    if (stage !== "pay" || !me || approved) return;
    let live = true;
    const check = () => getKyc().then((o) => live && setKycOk(o.base.status === "approved"), () => undefined);
    void check();
    const onShow = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [stage, me, approved]);
  const verified = approved || kycOk === true;

  const asked: RoomAsk[] = picks.map((p) => ({ roomId: p.room.id, ...(p.room.kind === "private" ? {} : p.whole ? { whole: true } : { bedIds: p.beds.map((b) => b.id) }) }));
  const body = {
    rooms: asked,
    moveIn,
    stay: unit,
    ...(unit === "month" ? { months: n } : { nights: n }),
  };
  const bodySig = JSON.stringify(body);
  const coupon = useOffers((code) => stayOffers(property.id, { ...body, ...(code ? { code } : {}) }), stage === "pay" && ready ? bodySig : null);
  const items = picks.reduce((s, p) => s + p.items, 0);
  const discount = Math.min(coupon.discount, items);
  const total = items - discount + property.platformFee;

  const here = () => {
    const q = new URLSearchParams({ from: moveIn, stay: unit, n: String(n) });
    if (choices.length) q.set("picks", picksText(choices));
    return `/stays/${property.id}/reserve?${q.toString()}`;
  };

  const backToPick = () => {
    setStage("pick");
    setFailure(null);
  };
  const change = (fn: () => void) => {
    fn();
    backToPick();
  };

  const toPay = () => {
    if (!me) {
      router.push(`/signin?next=${encodeURIComponent(here())}`);
      return;
    }
    setStage("pay");
    setFailure(null);
    window.scrollTo({ top: 0 });
  };

  const place = async () => {
    if (!ready) return;
    setBusy(true);
    setFailure(null);
    if (attempt.current?.sig !== bodySig) attempt.current = { sig: bodySig, key: newIdempotencyKey() };
    try {
      const placed = await reserveBeds(
        property.id,
        {
          ...body,
          ...(discount && coupon.applied ? { coupon: coupon.applied.code } : {}),
          returnTo: `${window.location.origin}/reservations`,
        },
        attempt.current.key,
      );
      window.location.assign(placed.checkoutUrl);
    } catch (err) {
      // A reservation that timed out may have been placed; the same key returns it instead of holding the bed twice.
      if (!keepIdempotencyKey(err)) attempt.current = null;
      if (err instanceof ApiError && err.code === "KYC_REQUIRED") {
        setKycOk(false);
      } else {
        setFailure(formError(err).message);
      }
      if (err instanceof ApiError && err.code === "CONFLICT") {
        free.reload();
        setStage("pick");
      }
      setBusy(false);
    }
  };

  const stayLine =
    unit === "month"
      ? `Moving in ${dayShort(moveIn)} · ${unitsText("month", n)} paid now`
      : `${dayShort(moveIn)} – ${dayShort(addDays(moveIn, n))} · ${unitsText("night", n)}`;
  const lineOf = (p: (typeof picks)[number]) => roomText({ name: p.room.name, kind: p.room.kind, whole: p.whole, beds: p.beds });
  const choiceLine = picks.length > 1 ? `${plural(picks.length, "room")}, ${plural(bedCount, "bed")}` : picks[0] ? lineOf(picks[0]) : null;

  return (
    <div className={order.page}>
      <div className={shop.head}>
        <h1 className={order.title}>{property.name}</h1>
        <p className={order.small}>{[property.addressDetail.line, property.addressDetail.city].join(", ")}</p>
      </div>

      {stage === "pick" ? (
        <>
          <section className={order.section} aria-labelledby="when-title">
            <h2 id="when-title" className={order.overline}>
              When
            </h2>
            {units.length > 1 && (
              <div className={shop.chips} role="group" aria-label="Stay">
                {units.map((u) => (
                  <button
                    key={u}
                    type="button"
                    className={shop.subChip}
                    aria-pressed={unit === u}
                    onClick={() =>
                      change(() => {
                        setUnit(u);
                        setCount(1);
                      })
                    }
                  >
                    {u === "month" ? "By the month" : "By the night"}
                  </button>
                ))}
              </div>
            )}
            <div className={styles.stayRow}>
              <label className={styles.field}>
                Move-in date
                <input
                  type="date"
                  value={moveIn}
                  min={today}
                  max={lastDay}
                  required
                  onChange={(e) => {
                    const v = e.target.value;
                    if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= today && v <= lastDay) change(() => setMoveIn(v));
                  }}
                />
              </label>
              {maxN > 1 && (
                <div className={styles.field}>
                  <span>{unit === "month" ? "Months to pay now" : "Nights"}</span>
                  <Stepper label={unit === "month" ? "months" : "nights"} value={n} min={1} max={maxN} onChange={(v) => change(() => setCount(v))} />
                </div>
              )}
            </div>
            <p className={order.faint}>
              {unit === "month"
                ? `You pay ${n === 1 ? "the first month" : `the first ${n} months`} here. You stay until you give ${plural(property.noticeDays, "day")}’ notice; rent after that is paid to the owner.`
                : `Check out on ${dayShort(addDays(moveIn, n))}.`}
            </p>
          </section>

          <section className={order.section} aria-labelledby="rooms-title">
            <h2 id="rooms-title" className={order.overline}>
              {property.rooms.some((r) => r.kind === "shared") ? "Pick beds or rooms" : "Pick your rooms"}
            </h2>
            <p className={order.small}>Booking for more people? Pick as many beds and rooms as you need and pay once.</p>
            <DotLegend picking />
            {free.error && !current ? (
              <div className={order.news} role="alert">
                <p className={order.small}>{formError(free.error).message}</p>
                <Button variant="secondary" onClick={free.reload}>
                  Try again
                </Button>
              </div>
            ) : !current ? (
              <div className={styles.rooms} aria-busy>
                <div className={shop.skeletonCard} />
              </div>
            ) : !current.reservable ? (
              <p className={order.small}>{`Reservations open ${rules.bookAheadDays} days ahead. Pick an earlier date.`}</p>
            ) : (
              <ul className={styles.rooms}>
                {current.rooms.map((r) => (
                  <RoomPick
                    key={r.id}
                    room={r}
                    view={property.rooms.find((x) => x.id === r.id)}
                    live={r.status === "live"}
                    choice={choices.find((c) => c.roomId === r.id)}
                    onChoose={(c) => change(() => setChoices((all) => [...all.filter((x) => x.roomId !== r.id), ...(c ? [c] : [])]))}
                  />
                ))}
              </ul>
            )}
            {gone.length > 0 && (
              <div className={order.news} role="alert">
                <p className={order.small}>{`${gone.join(", ")} ${gone.length === 1 ? "isn’t" : "aren’t"} free for these dates. Pick another bed, room or date.`}</p>
                <Button variant="ghost" onClick={() => setChoices(checked.filter((c) => c.got).map((c) => c.choice))}>
                  Take out what isn’t free
                </Button>
              </div>
            )}
            {tooMany && (
              <p className={order.error} role="alert">
                {`Reserve up to ${MAX_BEDS} beds at a time.`}
              </p>
            )}
          </section>
        </>
      ) : (
        <>
          <button type="button" className={events.textLink} onClick={backToPick}>
            ‹ Change room or dates
          </button>
          <div className={order.panel}>
            <strong>{picks.length > 1 || bedCount > 1 ? `${plural(bedCount, "bed")} in ${plural(picks.length, "room")}` : choiceLine}</strong>
            <span className={order.small}>{stayLine}</span>
            <dl className={order.prices}>
              {picks.length === 1 && bedCount === 1 ? (
                <PriceLine label={`Rent, ${unitsText(unit, n)}`} amount={items} />
              ) : (
                picks.map((p) => (
                  <PriceLine
                    key={p.room.id}
                    label={p.room.kind === "shared" && p.beds.length > 1 ? `${lineOf(p)} · ${p.beds.length} × ${money(p.items / p.beds.length)}` : lineOf(p)}
                    amount={p.items}
                  />
                ))
              )}
              {discount > 0 && coupon.applied && <PriceLine label={`Coupon ${coupon.applied.code}`} amount={discount} minus />}
              {property.platformFee > 0 && <PriceLine label="Platform fee" amount={property.platformFee} />}
              <PriceLine label="Total due today" amount={total} strong />
            </dl>
            <OwnerDues deposit={property.depositDetail} extras={property.extras} />
          </div>

          {!verified ? (
            <div className={order.news} role="status">
              <strong>Verify your identity first</strong>
              <p className={order.small}>
                {kycOk === null && approved === false
                  ? "Checking your verification…"
                  : "PGs and hostels on Ruxstar only take verified tenants, so the owner knows who’s moving in. It takes a few minutes with DigiLocker, your PAN and a selfie. Your picks are kept, so you can come back here after."}
              </p>
              <div>
                <ButtonLink href={`/verify?next=${encodeURIComponent(here())}`}>Verify now</ButtonLink>
              </div>
            </div>
          ) : (
            <section className={order.section}>
              <h2 className={order.overline}>Coupon</h2>
              <CheckoutCoupons
                offers={coupon.offers}
                applied={coupon.applied}
                discount={discount}
                problem={coupon.problem}
                busy={coupon.busy}
                module="stays"
                onApply={(code) => void coupon.apply(code)}
                onRemove={coupon.remove}
              />
            </section>
          )}
          <div className={events.factRow}>
            <Icon name="shield" size={18} />
            <span>{property.refundRule}</span>
          </div>
          <p className={order.faint}>{`You’ll pay on Cashfree’s secure page. ${picks.length > 1 ? "Everything you picked is" : picks[0]?.whole ? "The room is" : bedCount > 1 ? "The beds are" : "The bed is"} held for ${rules.holdMinutes} minutes while you pay.`}</p>
        </>
      )}

      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}

      <div className={shop.orderBar}>
        <span className={shop.orderText}>
          <strong>{choiceLine ? `${choiceLine} · ${money(stage === "pay" ? total : items)}` : "Pick beds or rooms"}</strong>
          <span className={order.faint}>{stayLine}</span>
        </span>
        {stage === "pick" ? (
          <Button disabled={!ready} onClick={toPay}>
            Continue
          </Button>
        ) : (
          <Button loading={busy} disabled={coupon.pricing || !ready || !verified} onClick={() => void place()}>
            {coupon.pricing ? "Working out the price…" : `Pay ${money(total)}`}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Reserving a PG or hostel: stay type, move-in date, months or nights, a bed or room, KYC, the coupon and Cashfree. */
export function ReserveScreen({ id, pick }: { id: string; pick: ReservePick }) {
  const property = useLoad(() => getProperty(id), id);
  const rules = useLoad(staysRules, "stays");
  const error = property.error ?? rules.error;
  if (property.data && rules.data) {
    const p = property.data;
    if (p.status !== "live" || !p.canReserve || !p.rooms.some((r) => r.status === "live")) {
      return (
        <Empty title={p.whyNot ?? "This place isn’t taking reservations right now."}>
          <p>Check the place’s page for its rooms and prices.</p>
          <ButtonLink href={`/stays/${id}`} variant="secondary">
            Back to the place
          </ButtonLink>
        </Empty>
      );
    }
    return <Reserve property={p} rules={rules.data} pick={pick} />;
  }
  if (error) {
    return (
      <Empty title={error instanceof ApiError && error.status === 404 ? "Place not found" : "Could not load this place"}>
        <p>{formError(error).message}</p>
        <Button
          variant="secondary"
          icon={<Icon name="refresh" size={16} />}
          onClick={() => {
            property.reload();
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
