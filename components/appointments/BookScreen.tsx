"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Input, Segmented } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { CheckoutCoupons } from "@/components/coupons/CheckoutCoupons";
import { useOffers } from "@/components/coupons/use-offers";
import { useLoad } from "@/components/vendor/use-load";
import { TextArea } from "@/components/vendor/parts";
import { DateStrip, Legend, PriceLine, SlotGrid } from "@/components/turf/booking";
import { formError } from "@/lib/api/account";
import {
  apptRules,
  bookingOffers,
  bookPlace,
  getPlace,
  placeTimes,
  type ApptModule,
  type ApptRulesView,
  type Gender,
  type PatientInput,
  type PlaceDetail,
} from "@/lib/api/appointments";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { money } from "@/lib/api/shops";
import type { PickSlot } from "@/lib/turf";
import {
  capital,
  closedWeekdaysFor,
  DAY_LONG,
  dayShort,
  GENDER_LABEL,
  GENDERS,
  minutesText,
  placeHref,
  rangeText,
  staffFor,
  stripDays,
  weekdayOf,
  WORDS,
} from "@/lib/appointments";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/turf/turf.module.css";

const STRIP_DAYS = 14;
const NOTE_MAX = 300;

interface PatientDraft {
  forSelf: boolean;
  name: string;
  age: string;
  gender: Gender | null;
  reason: string;
}

/** The patient as the API takes it, or what to fix first. */
function patientOf(draft: PatientDraft): { patient: PatientInput } | { problem: string } {
  const name = draft.name.trim();
  const age = Number(draft.age);
  if (name.length < 2) return { problem: "Enter the patient’s name." };
  if (!draft.age.trim() || !Number.isInteger(age) || age < 0 || age > 120) return { problem: "Enter the patient’s age in years, 0 to 120." };
  if (!draft.gender) return { problem: "Pick the patient’s gender." };
  const reason = draft.reason.trim();
  return { patient: { name, age, gender: draft.gender, forSelf: draft.forSelf, ...(reason ? { reason } : {}) } };
}

function Booking({ place, rules, initialServices, initialStaff, initialDay }: { place: PlaceDetail; rules: ApptRulesView; initialServices: string[]; initialStaff?: string; initialDay?: string }) {
  const router = useRouter();
  const me = useMe();
  const words = WORDS[place.module];
  const clinic = place.module === "clinic";
  const services = place.serviceList.filter((s) => s.status === "live");
  const [serviceIds, setServiceIds] = useState(() => initialServices.filter((id) => services.some((s) => s.id === id)).slice(0, rules.maxServicesPerBooking));
  const picked = serviceIds.map((id) => services.find((s) => s.id === id)!);
  const able = staffFor(picked, place.staffList);
  const [staffId, setStaffId] = useState<string | null>(initialStaff ?? null);
  const person = able.find((s) => s.id === staffId) ?? null;
  const [now] = useState(() => Date.now());
  const placeClosed = [0, 1, 2, 3, 4, 5, 6].filter((d) => !place.hours.some((h) => h.day === d));
  const staffClosed = closedWeekdaysFor(person ? [person] : able);
  const closedKey = [...new Set([...placeClosed, ...staffClosed])].join(",");
  const days = useMemo(
    () => stripDays(Math.min(STRIP_DAYS, rules.bookAheadDays + 1), now, closedKey ? closedKey.split(",").map(Number) : []),
    [now, closedKey, rules.bookAheadDays],
  );
  const [day, setDay] = useState(() => days.find((d) => d.key === initialDay)?.key ?? days.find((d) => !d.closed)?.key ?? days[0]!.key);
  const [chosen, setChosen] = useState<string | null>(null);
  const [stage, setStage] = useState<"pick" | "pay">("pick");
  const [note, setNote] = useState("");
  const [patient, setPatient] = useState<PatientDraft>({ forSelf: true, name: "", age: "", gender: null, reason: "" });
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ sig: string; key: string } | null>(null);

  const timesKey = serviceIds.length ? `${serviceIds.join(",")}|${person?.id ?? ""}|${day}` : null;
  const times = useLoad(
    () =>
      timesKey
        ? placeTimes(place.module, place.id, { date: day, serviceIds, ...(person ? { staffId: person.id } : {}) }).then((t) => ({ key: timesKey, times: t }))
        : Promise.resolve(null),
    timesKey ?? "",
  );
  const current = times.data && times.data.key === timesKey ? times.data.times : null;
  const slots = useMemo<PickSlot[]>(
    () => (current?.times ?? []).map((t) => ({ key: t.startAt, start: t.start, end: t.end, price: current!.items, state: t.free ? "free" : "booked" })),
    [current],
  );
  const time = current?.times.find((t) => t.startAt === chosen && t.free) ?? null;
  const lost = chosen !== null && current !== null && !time;
  const items = picked.reduce((sum, s) => sum + s.price, 0);
  const minutes = picked.reduce((sum, s) => sum + s.minutes, 0);

  const reloadTimes = times.reload;
  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && reloadTimes();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [reloadTimes]);

  const sig = JSON.stringify({ serviceIds, staffId: person?.id ?? null, startAt: time?.startAt ?? null });
  const coupon = useOffers((code) => bookingOffers(place.module, place.id, { serviceIds, ...(code ? { code } : {}) }), stage === "pay" && time ? sig : null);
  const discount = Math.min(coupon.discount, items);
  const total = items - discount + place.platformFee;

  const repick = () => {
    setChosen(null);
    setStage("pick");
    setFailure(null);
  };
  const toggleService = (id: string) => {
    if (serviceIds.includes(id)) setServiceIds(serviceIds.filter((s) => s !== id));
    else if (serviceIds.length >= rules.maxServicesPerBooking) {
      setNotice(`Book up to ${rules.maxServicesPerBooking} ${rules.maxServicesPerBooking === 1 ? words.service : words.services} at a time.`);
      return;
    } else setServiceIds([...serviceIds, id]);
    setNotice(null);
    repick();
  };
  const pickStaff = (id: string | null) => {
    setStaffId(id);
    repick();
  };
  const pickDay = (key: string) => {
    setDay(key);
    repick();
  };

  const toPay = () => {
    if (!me) {
      const query = new URLSearchParams({ services: serviceIds.join(","), date: day, ...(person ? { staff: person.id } : {}) });
      router.push(`/signin?next=${encodeURIComponent(`${placeHref(place.module, place.id)}/book?${query}`)}`);
      return;
    }
    if (clinic && patient.forSelf && !patient.name) setPatient({ ...patient, name: me.name });
    setStage("pay");
    setFailure(null);
    window.scrollTo({ top: 0 });
  };

  const book = async () => {
    if (!time) return;
    const who = clinic ? patientOf(patient) : null;
    if (who && "problem" in who) {
      setFailure(who.problem);
      return;
    }
    setBusy(true);
    setFailure(null);
    const body = {
      serviceIds,
      ...(person ? { staffId: person.id } : {}),
      startAt: time.startAt,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(who ? { patient: who.patient } : {}),
      ...(discount && coupon.applied ? { coupon: coupon.applied.code } : {}),
      returnTo: `${window.location.origin}/appointments?module=${place.module}`,
    };
    const bodySig = JSON.stringify(body);
    if (attempt.current?.sig !== bodySig) attempt.current = { sig: bodySig, key: newIdempotencyKey() };
    try {
      const placed = await bookPlace(place.module, place.id, body, attempt.current.key);
      if (placed.checkoutUrl) window.location.assign(placed.checkoutUrl);
      else router.replace(`/appointments/${place.module}/${placed.booking.id}?fresh=1`);
    } catch (err) {
      setFailure(formError(err).message);
      // A booking that timed out may have been placed; the same key returns it instead of holding the time twice.
      if (!keepIdempotencyKey(err)) attempt.current = null;
      if (err instanceof ApiError && err.code === "CONFLICT") {
        times.reload();
        setStage("pick");
      }
      setBusy(false);
    }
  };

  const weekday = DAY_LONG[weekdayOf(day)];
  const whoText = person ? `with ${person.name}` : `with any ${words.staff}`;
  const summary = time ? `${dayShort(day)} · ${rangeText(time.start, time.end)}` : "";

  return (
    <div className={order.page}>
      <div className={shop.head}>
        <h1 className={order.title}>{place.name}</h1>
        <p className={order.small}>{`${place.venue.address}, ${place.venue.city}`}</p>
      </div>

      {stage === "pick" ? (
        <>
          <section className={order.section} aria-labelledby="services-title">
            <h2 id="services-title" className={order.overline}>
              {capital(words.services)}
            </h2>
            <ul className={styles.addOns}>
              {services.map((s) => {
                const on = serviceIds.includes(s.id);
                return (
                  <li key={s.id}>
                    <span className={styles.addOnText}>
                      <strong>{s.name}</strong>
                      <span className={order.small}>{`${s.category.name} · ${minutesText(s.minutes)} · ${money(s.price)}`}</span>
                    </span>
                    <button type="button" className={shop.subChip} aria-pressed={on} aria-label={`${on ? "Remove" : "Add"} ${s.name}`} onClick={() => toggleService(s.id)}>
                      {on ? "Added" : "Add"}
                    </button>
                  </li>
                );
              })}
            </ul>
            {notice && (
              <p className={order.small} role="status">
                {notice}
              </p>
            )}
          </section>

          {picked.length > 0 && (
            <>
              <section className={order.section}>
                <h2 className={order.overline}>{capital(words.staff)}</h2>
                {able.length ? (
                  <div className={shop.chips} role="radiogroup" aria-label={capital(words.staff)}>
                    <button type="button" role="radio" className={shop.subChip} aria-checked={!person} onClick={() => pickStaff(null)}>
                      {`Any ${words.staff}`}
                    </button>
                    {able.map((s) => (
                      <button key={s.id} type="button" role="radio" className={shop.subChip} aria-checked={person?.id === s.id} onClick={() => pickStaff(s.id)}>
                        {s.title ? `${s.name} · ${s.title}` : s.name}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className={order.small}>{`No ${words.staff} at this ${words.place} does all of these. Book them separately.`}</p>
                )}
              </section>

              {able.length > 0 && (
                <>
                  <DateStrip days={days} value={day} onChange={pickDay} />
                  <section className={order.section} aria-labelledby="times-title">
                    <h2 id="times-title" className={order.overline}>
                      {`${dayShort(day)} · ${minutesText(minutes)}`}
                    </h2>
                    {times.error && !current ? (
                      <div className={order.news} role="alert">
                        <p className={order.small}>{formError(times.error).message}</p>
                        <Button variant="secondary" onClick={times.reload}>
                          Try again
                        </Button>
                      </div>
                    ) : !current ? (
                      <div className={styles.slots} aria-busy>
                        <div className={shop.skeletonCard} />
                      </div>
                    ) : !current.open ? (
                      <p className={order.small}>{`${person ? person.name : `No ${words.staff} for this`} isn’t in on ${weekday}s. Try another date.`}</p>
                    ) : !current.bookable ? (
                      <p className={order.small}>{`Appointments open ${rules.bookAheadDays} days ahead. Pick an earlier date.`}</p>
                    ) : (
                      <SlotGrid slots={slots} selected={chosen ? [chosen] : []} onPick={(key) => setChosen(key === chosen ? null : key)} />
                    )}
                    <Legend states={["free", "selected", "booked"]} />
                    {lost && (
                      <p className={order.error} role="alert">
                        Someone just booked that time. Pick another.
                      </p>
                    )}
                  </section>
                </>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <button type="button" className={events.textLink} onClick={() => setStage("pick")}>
            ‹ Change time
          </button>
          <div className={order.panel}>
            <strong>{summary}</strong>
            <span className={order.small}>{`${picked.map((s) => s.name).join(", ")} · ${whoText}`}</span>
            <dl className={order.prices}>
              {picked.map((s) => (
                <PriceLine key={s.id} label={s.name} amount={s.price} />
              ))}
              {discount > 0 && coupon.applied && <PriceLine label={`Coupon ${coupon.applied.code}`} amount={discount} minus />}
              {place.platformFee > 0 && <PriceLine label="Platform fee" amount={place.platformFee} />}
              <PriceLine label="Total" amount={total} strong />
            </dl>
          </div>

          {clinic ? (
            <section className={order.section}>
              <h2 className={order.overline}>Patient</h2>
              <Segmented
                label="Who is it for"
                options={[
                  { value: "self", label: "Myself" },
                  { value: "other", label: "Someone else" },
                ]}
                value={patient.forSelf ? "self" : "other"}
                onChange={(v) => setPatient({ ...patient, forSelf: v === "self", name: v === "self" ? me?.name ?? "" : "" })}
              />
              <Input label="Name" value={patient.name} maxLength={80} autoComplete={patient.forSelf ? "name" : "off"} onChange={(e) => setPatient({ ...patient, name: e.target.value })} />
              <Input label="Age" inputMode="numeric" value={patient.age} maxLength={3} onChange={(e) => setPatient({ ...patient, age: e.target.value.replace(/\D/g, "") })} />
              <div className={vendor.field}>
                <span className={vendor.label}>Gender</span>
                <Segmented label="Gender" options={GENDERS.map((g) => ({ value: g, label: GENDER_LABEL[g] }))} value={patient.gender} onChange={(g) => setPatient({ ...patient, gender: g })} />
              </div>
              <TextArea
                label="What it’s about (optional)"
                value={patient.reason}
                onChange={(reason) => setPatient({ ...patient, reason })}
                max={NOTE_MAX}
                placeholder="Only the clinic sees this"
              />
            </section>
          ) : (
            <section className={order.section}>
              <TextArea label="Note for the salon (optional)" value={note} onChange={setNote} max={NOTE_MAX} placeholder="For example a style you want" />
            </section>
          )}

          <section className={order.section}>
            <h2 className={order.overline}>Coupon</h2>
            <CheckoutCoupons
              offers={coupon.offers}
              applied={coupon.applied}
              discount={discount}
              problem={coupon.problem}
              busy={coupon.busy}
              module={place.module}
              onApply={(code) => void coupon.apply(code)}
              onRemove={coupon.remove}
            />
          </section>
          <div className={events.factRow}>
            <Icon name="shield" size={18} />
            <span>{place.refundRule}</span>
          </div>
          <div className={events.factRow}>
            <Icon name="calendar" size={18} />
            <span>{place.changeRule ?? `This ${words.place} doesn’t allow time changes after booking.`}</span>
          </div>
          <p className={order.faint}>{`You’ll pay on Cashfree’s secure page. The time is held for ${rules.holdMinutes} minutes while you pay.`}</p>
        </>
      )}

      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}

      <div className={shop.orderBar}>
        <span className={shop.orderText}>
          <strong>{time ? `${summary} · ${money(stage === "pay" ? total : items)}` : picked.length ? "Pick a time" : `Pick a ${words.service}`}</strong>
          <span className={order.faint}>{picked.length ? `${minutesText(minutes)} ${whoText}` : place.city}</span>
        </span>
        {stage === "pick" ? (
          <Button disabled={!time} onClick={toPay}>
            Continue
          </Button>
        ) : (
          <Button loading={busy} disabled={coupon.pricing || !time} onClick={() => void book()}>
            {coupon.pricing ? "Working out the price…" : `Pay ${money(total)}`}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Booking a salon or clinic: services, who does them, a date and a start time, then the patient or a note, the coupon and Cashfree. Same as the app. */
export function BookScreen({ module, id, services, staff, date }: { module: ApptModule; id: string; services: string[]; staff?: string; date?: string }) {
  const place = useLoad(() => getPlace(module, id), id);
  const rules = useLoad(() => apptRules(module), module);
  const words = WORDS[module];
  const error = place.error ?? rules.error;
  if (place.data && rules.data) {
    const p = place.data;
    if (p.status !== "live" || !p.canBook || !p.serviceList.some((s) => s.status === "live")) {
      return (
        <Empty title={p.whyNot ?? `This ${words.place} isn’t taking bookings right now.`}>
          <p>{`Check the ${words.place}’s page for its ${words.services} and prices.`}</p>
          <ButtonLink href={placeHref(module, id)} variant="secondary">
            {`Back to the ${words.place}`}
          </ButtonLink>
        </Empty>
      );
    }
    return <Booking place={p} rules={rules.data} initialServices={services} initialStaff={staff} initialDay={date} />;
  }
  if (error) {
    return (
      <Empty title={error instanceof ApiError && error.status === 404 ? `${capital(words.place)} not found` : `Could not load this ${words.place}`}>
        <p>{formError(error).message}</p>
        <Button
          variant="secondary"
          icon={<Icon name="refresh" size={16} />}
          onClick={() => {
            place.reload();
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
