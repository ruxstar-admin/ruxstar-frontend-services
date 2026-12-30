"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, ButtonLink, Icon, Input } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { CheckoutCoupons } from "@/components/coupons/CheckoutCoupons";
import { useOffers } from "@/components/coupons/use-offers";
import { useLoad } from "@/components/vendor/use-load";
import { TextArea } from "@/components/vendor/parts";
import { PriceLine } from "@/components/turf/booking";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { bookHall, bookingOffers, getVenue, hallsRules, type HallPick, type HallsRulesView, type ServicePick, type SessionName, type VenueDetail } from "@/lib/api/halls";
import { money } from "@/lib/api/shops";
import {
  addDays,
  bookedServiceText,
  bookHref,
  breakdownOf,
  type Breakdown,
  CHARGE_LABEL,
  DEPOSIT_RULE,
  dayShort,
  dayText,
  FOOD_LABEL,
  istToday,
  MAX_ORDER_TOTAL,
  monthOf,
  offersBareHall,
  plateText,
  plural,
  rangeText,
  SESSION_LABEL,
  termsLine,
  venueHref,
} from "@/lib/halls";
import { pickedServices, ServicePicker } from "./Services";
import { MonthGrid, useHallCalendar } from "./MonthGrid";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";
import turf from "@/components/turf/turf.module.css";
import styles from "./halls.module.css";

const NOTE_MAX = 300;

/** What the first checkout asks for: the deposit goes with the last payment, so with this one when there is no balance. */
const nowOf = (b: Breakdown) => b.advance + (b.balance === 0 ? b.deposit : 0);

function Booking({ venue, rules, initial }: { venue: VenueDetail; rules: HallsRulesView; initial: { hall?: string; date?: string; session?: SessionName } }) {
  const router = useRouter();
  const me = useMe();
  const halls = venue.hallList.filter((h) => h.status === "live");
  const packages = venue.packages.filter((p) => p.status === "live");
  const addOnList = venue.addOns.filter((a) => a.status === "live");
  const [today] = useState(() => istToday());
  const lastDay = addDays(today, rules.bookAheadDays);
  const [hallId, setHallId] = useState(() => halls.find((h) => h.id === initial.hall)?.id ?? halls[0]!.id);
  const hall = halls.find((h) => h.id === hallId)!;
  const [month, setMonth] = useState(() => monthOf(initial.date && initial.date >= today && initial.date <= lastDay ? initial.date : today));
  const [date, setDate] = useState<string | null>(initial.date ?? null);
  const [session, setSession] = useState<SessionName | null>(initial.session ?? null);
  const [packageId, setPackageId] = useState<string | null>(() => (offersBareHall(packages) ? null : packages.find((p) => p.kind === "hall_only")!.id));
  const [servicePicks, setServicePicks] = useState<ServicePick[]>([]);
  const [guestsText, setGuestsText] = useState("");
  const [addOnIds, setAddOnIds] = useState<string[]>([]);
  const [stage, setStage] = useState<"pick" | "pay">("pick");
  const [note, setNote] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ sig: string; key: string } | null>(null);

  const { calendar, error, reload } = useHallCalendar(hallId, month);
  const day = calendar?.days.find((d) => d.date === date) ?? null;
  const slot = day?.bookable ? (day.sessions.find((s) => s.session === session && s.free) ?? null) : null;
  const lost = session !== null && day !== null && !slot;
  const pkg = packages.find((p) => p.id === packageId) ?? null;
  const catering = pkg?.kind === "catering";
  const guests = guestsText ? Number(guestsText) : null;
  const guestsProblem =
    guests !== null && (guests < 1 || guests > hall.floating)
      ? `${hall.name} takes up to ${plural(hall.floating, "guest")}.`
      : catering && guests === null
        ? "Catering is priced by the plate: say how many guests are coming."
        : null;
  const picked = addOnList.filter((a) => addOnIds.includes(a.id));
  const services = pickedServices(pkg, servicePicks);
  const ready = !!slot && !guestsProblem;
  const pickPackage = (id: string | null) => {
    setPackageId(id);
    setServicePicks([]);
  };

  const pick: HallPick | null = slot && date ? { date, session: slot.session, packageId, guests, addOnIds, ...(services.length ? { services: services.map(({ id, by }) => ({ id, by })) } : {}) } : null;
  const sig = JSON.stringify({ hallId, pick });
  const coupon = useOffers((code) => bookingOffers(hallId, { ...pick!, ...(code ? { code } : {}) }), stage === "pay" && pick && ready ? sig : null);
  const price = slot && date ? breakdownOf({ date, start: slot.start, hallPrice: slot.price, pkg, guests, addOns: picked, services, charges: venue.charges, deposit: venue.deposit, discount: 0, platformFee: venue.platformFee, terms: venue.terms }) : null;
  const discount = price ? Math.min(coupon.discount, price.items) : 0;
  const final = slot && date ? breakdownOf({ date, start: slot.start, hallPrice: slot.price, pkg, guests, addOns: picked, services, charges: venue.charges, deposit: venue.deposit, discount, platformFee: venue.platformFee, terms: venue.terms }) : null;
  const tooBig = !!final && (final.advance > MAX_ORDER_TOTAL || final.balance + final.deposit > MAX_ORDER_TOTAL || nowOf(final) > MAX_ORDER_TOTAL);

  const repick = () => {
    setStage("pick");
    setFailure(null);
  };
  const pickHall = (id: string) => {
    setHallId(id);
    setSession(null);
    repick();
  };
  const pickDate = (d: string) => {
    setDate(d);
    setSession(null);
    repick();
  };
  const toggleAddOn = (id: string) => setAddOnIds(addOnIds.includes(id) ? addOnIds.filter((a) => a !== id) : [...addOnIds, id]);

  const toPay = () => {
    if (!me) {
      router.push(`/signin?next=${encodeURIComponent(bookHref(venue.id, { hall: hallId, date: date ?? undefined, session: session ?? undefined }))}`);
      return;
    }
    setStage("pay");
    setFailure(null);
    window.scrollTo({ top: 0 });
  };

  const book = async () => {
    if (!pick) return;
    setBusy(true);
    setFailure(null);
    const body = {
      ...pick,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(discount && coupon.applied ? { coupon: coupon.applied.code } : {}),
      returnTo: `${window.location.origin}/hall-bookings`,
    };
    const bodySig = JSON.stringify({ hallId, body });
    if (attempt.current?.sig !== bodySig) attempt.current = { sig: bodySig, key: newIdempotencyKey() };
    try {
      const placed = await bookHall(hallId, body, attempt.current.key);
      if (placed.checkoutUrl) window.location.assign(placed.checkoutUrl);
      else router.replace(`/hall-bookings/${placed.booking.id}?fresh=1`);
    } catch (err) {
      setFailure(formError(err).message);
      // A booking that timed out may have been placed; the same key returns it instead of holding the date twice.
      if (!keepIdempotencyKey(err)) attempt.current = null;
      if (err instanceof ApiError && err.code === "CONFLICT") {
        reload();
        setStage("pick");
      }
      setBusy(false);
    }
  };

  const summary = slot && date ? `${dayShort(date)} · ${SESSION_LABEL[slot.session]} · ${rangeText(slot.start, slot.end)}` : "";
  const shown = stage === "pay" ? final : price;

  return (
    <div className={order.page}>
      <div className={shop.head}>
        <h1 className={order.title}>{venue.name}</h1>
        <p className={order.small}>{`${venue.venue.address}, ${venue.venue.city}`}</p>
      </div>

      {stage === "pick" ? (
        <>
          {halls.length > 1 && (
            <section className={order.section}>
              <h2 className={order.overline}>Hall</h2>
              <div className={shop.chips} role="radiogroup" aria-label="Hall">
                {halls.map((h) => (
                  <button key={h.id} type="button" role="radio" className={shop.subChip} aria-checked={h.id === hallId} onClick={() => pickHall(h.id)}>
                    {`${h.name} · up to ${h.floating.toLocaleString("en-IN")}`}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className={order.section} aria-labelledby="date-title">
            <h2 id="date-title" className={order.overline}>
              Date
            </h2>
            <MonthGrid calendar={calendar} error={error} reload={reload} month={month} onMonth={setMonth} first={monthOf(today)} last={monthOf(lastDay)} value={date} onPick={pickDate} />
          </section>

          {day && (
            <section className={order.section} aria-labelledby="session-title">
              <h2 id="session-title" className={order.overline}>
                {`Session on ${dayShort(day.date)}`}
              </h2>
              <ul className={styles.sessions}>
                {day.sessions.map((s) => (
                  <li key={s.session}>
                    <button
                      type="button"
                      className={turf.slot}
                      data-state={s.free ? (s.weekend ? "peak" : "free") : "booked"}
                      disabled={!s.free}
                      aria-pressed={session === s.session}
                      onClick={() => setSession(session === s.session ? null : s.session)}
                    >
                      <span className={turf.slotTime}>{SESSION_LABEL[s.session]}</span>
                      <span className={turf.slotPrice}>{`${rangeText(s.start, s.end)} · ${s.free ? money(s.price) : "Taken"}`}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {day.sessions.some((s) => s.weekend) && <p className={order.faint}>Weekend prices apply on this day.</p>}
              {lost && (
                <p className={order.error} role="alert">
                  That session was just taken. Pick another.
                </p>
              )}
            </section>
          )}

          {slot && (
            <>
              <section className={order.section} aria-labelledby="package-title">
                <h2 id="package-title" className={order.overline}>
                  Package
                </h2>
                <div className={shop.chips} role="radiogroup" aria-label="Package">
                  {offersBareHall(packages) && (
                    <button type="button" role="radio" className={shop.subChip} aria-checked={packageId === null} onClick={() => pickPackage(null)}>
                      Hall Only
                    </button>
                  )}
                  {packages.map((p) => (
                    <button key={p.id} type="button" role="radio" className={shop.subChip} aria-checked={packageId === p.id} onClick={() => pickPackage(p.id)}>
                      {p.name}
                    </button>
                  ))}
                </div>
                {pkg && (
                  <div className={order.panel}>
                    <strong>{pkg.food ? `${pkg.name} · ${FOOD_LABEL[pkg.food]}` : pkg.name}</strong>
                    {catering && <span className={order.small}>{plateText(pkg)}</span>}
                    {pkg.menu && <span className={order.faint}>{pkg.menu}</span>}
                  </div>
                )}
                <Input
                  label={catering ? "Guests" : "Guests (optional)"}
                  inputMode="numeric"
                  value={guestsText}
                  maxLength={5}
                  hint={catering && pkg?.minPlates ? `At least ${pkg.minPlates} plates are charged.` : `Up to ${hall.floating.toLocaleString("en-IN")} in ${hall.name}.`}
                  error={guestsText || catering ? (guestsProblem ?? undefined) : undefined}
                  onChange={(e) => setGuestsText(e.target.value.replace(/\D/g, ""))}
                />
              </section>

              {pkg && <ServicePicker pkg={pkg} picks={servicePicks} onChange={setServicePicks} />}

              {addOnList.length > 0 && (
                <section className={order.section} aria-labelledby="addons-title">
                  <h2 id="addons-title" className={order.overline}>
                    Add-ons
                  </h2>
                  <ul className={turf.addOns}>
                    {addOnList.map((a) => {
                      const on = addOnIds.includes(a.id);
                      return (
                        <li key={a.id}>
                          <span className={turf.addOnText}>
                            <strong>{a.name}</strong>
                            <span className={order.small}>{[money(a.price), a.description].filter(Boolean).join(" · ")}</span>
                          </span>
                          <button type="button" className={shop.subChip} aria-pressed={on} aria-label={`${on ? "Remove" : "Add"} ${a.name}`} onClick={() => toggleAddOn(a.id)}>
                            {on ? "Added" : "Add"}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <button type="button" className={events.textLink} onClick={repick}>
            ‹ Change the booking
          </button>
          <section className={order.section}>
            <TextArea label="Note for the venue (optional)" value={note} onChange={setNote} max={NOTE_MAX} placeholder="For example the occasion, or timings for decoration" />
          </section>
          <section className={order.section}>
            <h2 className={order.overline}>Coupon</h2>
            <CheckoutCoupons
              offers={coupon.offers}
              applied={coupon.applied}
              discount={discount}
              problem={coupon.problem}
              busy={coupon.busy}
              module="halls"
              onApply={(code) => void coupon.apply(code)}
              onRemove={coupon.remove}
            />
          </section>
        </>
      )}

      {shown && slot && (
        <div className={order.panel}>
          <strong>{summary}</strong>
          <span className={order.small}>{[hall.name, guests ? plural(guests, "guest") : null, pkg?.name].filter(Boolean).join(" · ")}</span>
          <dl className={order.prices}>
            <PriceLine label={`${hall.name}, ${SESSION_LABEL[slot.session].toLowerCase()}`} amount={shown.hall} />
            {shown.catering > 0 && pkg && <PriceLine label={`${pkg.name}, ${plural(shown.plates, "plate")}`} amount={shown.catering} />}
            {picked.map((a) => (
              <PriceLine key={a.id} label={a.name} amount={a.price} />
            ))}
            {services.map((s) => (
              <PriceLine key={s.id} label={bookedServiceText(s)} amount={s.price} />
            ))}
            {shown.charges.map((c) => (
              <PriceLine key={c.kind} label={CHARGE_LABEL[c.kind]} amount={c.price} />
            ))}
            {shown.discount > 0 && coupon.applied && <PriceLine label={`Coupon ${coupon.applied.code}`} amount={shown.discount} minus />}
            {shown.platformFee > 0 && <PriceLine label="Platform fee" amount={shown.platformFee} />}
            <PriceLine label="Total" amount={shown.total} strong />
          </dl>
          <dl className={order.prices}>
            <PriceLine label={shown.balance ? "Advance, paid now" : "Paid now, in full"} amount={shown.advance} strong />
            {shown.balance === 0 && shown.deposit > 0 && <PriceLine label="Refundable deposit, paid now" amount={shown.deposit} />}
            {shown.balance > 0 && shown.balanceDueAt && <PriceLine label={`Balance, due online by ${dayText(shown.balanceDueAt)}`} amount={shown.balance} />}
            {shown.balance > 0 && shown.deposit > 0 && <PriceLine label="Refundable deposit, with the balance" amount={shown.deposit} />}
          </dl>
          <span className={order.faint}>{termsLine(venue.terms)}</span>
          {shown.deposit > 0 && <span className={order.faint}>{`The deposit is refundable. ${DEPOSIT_RULE}`}</span>}
        </div>
      )}

      {stage === "pay" && (
        <>
          <div className={events.factRow}>
            <Icon name="shield" size={18} />
            <span>{venue.refundRule}</span>
          </div>
          <p className={order.faint}>{`You’ll pay on Cashfree’s secure page. The session is held for ${rules.holdMinutes} minutes while you pay. A GST invoice comes with each payment.`}</p>
        </>
      )}

      {tooBig && (
        <p className={order.error} role="alert">
          Payments over ₹5,00,000 can’t be made online. Pick fewer plates or add-ons.
        </p>
      )}
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}

      <div className={shop.orderBar}>
        <span className={shop.orderText}>
          <strong>{shown && slot ? `${money(nowOf(shown))} now` : date ? "Pick a session" : "Pick a date"}</strong>
          <span className={order.faint}>{shown && shown.balance > 0 ? `${money(shown.balance + shown.deposit)} later · ${money(shown.total + shown.deposit)} in all` : venue.city}</span>
        </span>
        {stage === "pick" ? (
          <Button disabled={!ready || tooBig} onClick={toPay}>
            Continue
          </Button>
        ) : (
          <Button loading={busy} disabled={coupon.pricing || !ready || tooBig} onClick={() => void book()}>
            {coupon.pricing ? "Working out the price…" : final ? `Pay ${money(nowOf(final))}` : "Pay"}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Booking a hall: the hall, a date and session, a package with plates, add-ons, then a note, the coupon and Cashfree for the advance. */
export function BookScreen({ id, hall, date, session }: { id: string; hall?: string; date?: string; session?: SessionName }) {
  const venue = useLoad(() => getVenue(id), id);
  const rules = useLoad(() => hallsRules(), "halls");
  const error = venue.error ?? rules.error;
  if (venue.data && rules.data) {
    const v = venue.data;
    if (v.status !== "live" || !v.canBook || !v.hallList.some((h) => h.status === "live")) {
      return (
        <Empty title={v.whyNot ?? "This venue isn’t taking bookings right now."}>
          <p>Check the venue’s page for its halls and prices.</p>
          <ButtonLink href={venueHref(id)} variant="secondary">
            Back to the venue
          </ButtonLink>
        </Empty>
      );
    }
    return <Booking venue={v} rules={rules.data} initial={{ hall, date, session }} />;
  }
  if (error) {
    return (
      <Empty title={error instanceof ApiError && error.status === 404 ? "Venue not found" : "Could not load this venue"}>
        <p>{formError(error).message}</p>
        <Button
          variant="secondary"
          icon={<Icon name="refresh" size={16} />}
          onClick={() => {
            venue.reload();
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
