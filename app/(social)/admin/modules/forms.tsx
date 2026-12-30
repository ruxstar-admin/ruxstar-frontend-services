"use client";

import { useState } from "react";
import { useCan } from "@/components/admin/AdminFrame";
import { Fact, styles } from "@/components/admin/parts";
import { useSecondPerson } from "@/components/admin/SecondPerson";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Card, Input, Switch, useToast } from "@/components/ui";
import { PAUSED_HINT, PAUSED_LABEL, pausedLine, pausedProblem, readPaused } from "@/lib/deliveries";
import { formError } from "@/lib/api/account";
import { updateModule, type ModulePatch, type ModuleSettings } from "@/lib/api/admin";
import type { GigCategory } from "@/lib/api/gigs";
import { titleCase } from "@/lib/api/vendor";
import { categoriesChanged, categoriesProblem, categoryKeyOf, FILE_TYPES, MAX_CATEGORIES } from "@/lib/gigs";
import { MODULE_LABEL } from "./labels";

const percentOf = (bps: number) => String(bps / 100);
const rupeesOf = (paise: number) => String(paise / 100);
const MAX_FEE_RUPEES = 500;
const MAX_PAYOUT_FEE_RUPEES = 100;
const MAX_MIN_PAYOUT_RUPEES = 100_000;
const paiseOf = (rupees: string) => (rupees.trim() === "" ? NaN : Math.round(Number(rupees) * 100));

/** The fee taken from each withdrawal and the least that can be withdrawn: vendors' on the ledger, Ruxstar partners' on delivery. Same as the app. */
export function Withdrawals({ m, payouts, onSaved }: { m: ModuleSettings; payouts: NonNullable<ModuleSettings["payouts"]>; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const who = m.module === "delivery" ? "partner" : "vendor";
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [fee, setFee] = useState(rupeesOf(payouts.fee));
  const [minimum, setMinimum] = useState(rupeesOf(payouts.minimum));
  const second = useSecondPerson();
  const [busy, setBusy] = useState(false);

  const feePaise = paiseOf(fee);
  const minPaise = paiseOf(minimum);
  const feeError = Number.isFinite(feePaise) && feePaise >= 0 && feePaise <= MAX_PAYOUT_FEE_RUPEES * 100 ? undefined : `Enter an amount from 0 to ${MAX_PAYOUT_FEE_RUPEES}`;
  const minError =
    !Number.isFinite(minPaise) || minPaise < 100 || minPaise > MAX_MIN_PAYOUT_RUPEES * 100
      ? `Enter an amount from 1 to ${MAX_MIN_PAYOUT_RUPEES.toLocaleString("en-IN")}`
      : !feeError && minPaise < feePaise + 100
        ? "At least ₹1 more than the fee"
        : undefined;
  const changed = feePaise !== payouts.fee || minPaise !== payouts.minimum;

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, { payoutFee: feePaise, minPayout: minPaise });
      onSaved(done);
      if (done.payouts) {
        setFee(rupeesOf(done.payouts.fee));
        setMinimum(rupeesOf(done.payouts.minimum));
      }
      toast("Withdrawal settings saved.", "success");
    } catch (err) {
      if (second.needed(err, { kind: "module", target: m.module, change: { payoutFee: feePaise, minPayout: minPaise } })) return;
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.toolbar}>
      <Input
        label="Fee taken from each withdrawal"
        inputMode="decimal"
        prefix="₹"
        value={fee}
        onChange={(e) => setFee(e.target.value.replace(/[^\d.]/g, ""))}
        disabled={!canManage}
        hint={`Covers Cashfree's charge. The ${who} gets the rest. 0 for none.`}
        error={feeError}
      />
      <Input
        label={`Least a ${who} can withdraw`}
        inputMode="decimal"
        prefix="₹"
        value={minimum}
        onChange={(e) => setMinimum(e.target.value.replace(/[^\d.]/g, ""))}
        disabled={!canManage}
        error={minError}
      />
      {canManage && (
        <Button variant="secondary" disabled={!!feeError || !!minError || !changed} loading={busy} onClick={() => void save()}>
          Save withdrawal settings
        </Button>
      )}
      {second.panel}
    </div>
  );
}

const MAX_RATE_RUPEES = 1000;
const wholeOf = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);
const rupeeError = (paise: number) => (Number.isFinite(paise) && paise >= 0 && paise <= MAX_RATE_RUPEES * 100 ? undefined : `Enter an amount from 0 to ${MAX_RATE_RUPEES}`);
const rupees = (set: (v: string) => void) => (value: string) => set(value.replace(/[^\d.]/g, ""));
const whole = (set: (v: string) => void) => (value: string) => set(value.replace(/\D/g, ""));

/** Delivery only: what a Ruxstar partner is paid for a trip, the most a shop can charge, and how long an offer waits. Same as the app. */
export function DeliveryRates({ m, delivery: d, onSaved }: { m: ModuleSettings; delivery: NonNullable<ModuleSettings["delivery"]>; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [riderBase, setRiderBase] = useState(rupeesOf(d.riderRate.base));
  const [riderKm, setRiderKm] = useState(String(d.riderRate.includedKm));
  const [riderPerKm, setRiderPerKm] = useState(rupeesOf(d.riderRate.perKm));
  const [shopBase, setShopBase] = useState(rupeesOf(d.shopFeeMax.base));
  const [shopPerKm, setShopPerKm] = useState(rupeesOf(d.shopFeeMax.perKm));
  const [minutes, setMinutes] = useState(String(d.offerMinutes));
  const [areas, setAreas] = useState(d.areas.map(titleCase).join(", "));
  const [couriers, setCouriers] = useState(d.couriers);
  const [paused, setPaused] = useState(pausedLine(d.pausedCouriers ?? []));
  const second = useSecondPerson();
  const [busy, setBusy] = useState(false);

  const riderRate = { base: paiseOf(riderBase), includedKm: wholeOf(riderKm), perKm: paiseOf(riderPerKm) };
  const shopFeeMax = { base: paiseOf(shopBase), perKm: paiseOf(shopPerKm) };
  const offerMinutes = wholeOf(minutes);
  const areaList = [...new Set(areas.split(",").map((a) => a.trim().toLowerCase()).filter(Boolean))];
  const pausedCouriers = readPaused(paused);
  const errors = {
    paused: pausedProblem(pausedCouriers),
    riderBase: rupeeError(riderRate.base),
    riderKm: riderRate.includedKm >= 0 && riderRate.includedKm <= 50 ? undefined : "Enter whole km from 0 to 50",
    riderPerKm: rupeeError(riderRate.perKm),
    shopBase: rupeeError(shopFeeMax.base),
    shopPerKm: rupeeError(shopFeeMax.perKm),
    minutes: offerMinutes >= 1 && offerMinutes <= 120 ? undefined : "Enter whole minutes from 1 to 120",
    areas: areaList.some((a) => a.length < 2 || a.length > 60 || (/^\d/.test(a) && !/^[1-9]\d{5}$/.test(a))) ? "Enter cities or 6-digit pincodes" : undefined,
  };
  const invalid = Object.values(errors).some(Boolean);
  const changed =
    riderRate.base !== d.riderRate.base ||
    riderRate.includedKm !== d.riderRate.includedKm ||
    riderRate.perKm !== d.riderRate.perKm ||
    shopFeeMax.base !== d.shopFeeMax.base ||
    shopFeeMax.perKm !== d.shopFeeMax.perKm ||
    offerMinutes !== d.offerMinutes ||
    couriers !== d.couriers ||
    pausedLine(pausedCouriers) !== pausedLine(d.pausedCouriers ?? []) ||
    areaList.join() !== d.areas.join();

  async function save() {
    setBusy(true);
    try {
      onSaved(await updateModule(m.module, { riderRate, shopFeeMax, offerMinutes, areas: areaList, couriers, pausedCouriers }));
      toast("Delivery rates saved.", "success");
    } catch (err) {
      if (second.needed(err, { kind: "module", target: m.module, change: { riderRate, shopFeeMax, offerMinutes, areas: areaList, couriers, pausedCouriers } })) return;
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Input
        label="Where Ruxstar delivers"
        value={areas}
        onChange={(e) => setAreas(e.target.value)}
        disabled={!canManage}
        placeholder="Hyderabad, 500081"
        hint="Cities or 6-digit pincodes, separated by commas. Shops that deliver themselves aren’t limited to these."
        error={errors.areas}
      />
      <Switch checked={couriers} onChange={setCouriers} disabled={!canManage || (!d.couriersReady && !couriers)} description={d.couriersReady ? "Shops on Automatic get a courier when nobody else can take a print or local shop order. Ruxstar's Shiprocket wallet pays, and the shop's share gives it back." : "Add the Shiprocket login on the server first."}>
        Send parcels by courier
      </Switch>
      <Input label={PAUSED_LABEL} value={paused} onChange={(e) => setPaused(e.target.value)} disabled={!canManage} placeholder="None" hint={PAUSED_HINT} error={errors.paused} />
      <div className={styles.group}>
        <h3 className={styles.label}>Ruxstar partner pay, per trip</h3>
        <p className={styles.muted}>Paid to the partner out of the shop&apos;s share. The partner keeps all of it.</p>
      </div>
      <div className={styles.toolbar}>
        <Input label="Base (₹)" inputMode="decimal" value={riderBase} onChange={(e) => rupees(setRiderBase)(e.target.value)} disabled={!canManage} error={errors.riderBase} />
        <Input label="Covers (km)" inputMode="numeric" value={riderKm} onChange={(e) => whole(setRiderKm)(e.target.value)} disabled={!canManage} error={errors.riderKm} />
        <Input label="Each km after (₹)" inputMode="decimal" value={riderPerKm} onChange={(e) => rupees(setRiderPerKm)(e.target.value)} disabled={!canManage} error={errors.riderPerKm} />
      </div>
      <h3 className={styles.label}>Most a shop can charge customers</h3>
      <div className={styles.toolbar}>
        <Input label="Base (₹)" inputMode="decimal" value={shopBase} onChange={(e) => rupees(setShopBase)(e.target.value)} disabled={!canManage} error={errors.shopBase} />
        <Input label="Per km (₹)" inputMode="decimal" value={shopPerKm} onChange={(e) => rupees(setShopPerKm)(e.target.value)} disabled={!canManage} error={errors.shopPerKm} />
      </div>
      <div className={styles.toolbar}>
        <Input
          label="Offer waits (minutes)"
          inputMode="numeric"
          value={minutes}
          onChange={(e) => whole(setMinutes)(e.target.value)}
          disabled={!canManage}
          hint="If no partner accepts by then, the offer is cancelled and the shop is told."
          error={errors.minutes}
        />
        {canManage && (
          <Button variant="secondary" disabled={invalid || !changed} loading={busy} onClick={() => void save()}>
            Save delivery rates
          </Button>
        )}
      </div>
      {second.panel}
    </>
  );
}

type EventRules = NonNullable<ModuleSettings["eventRules"]>;
type RuleKey = keyof EventRules;

/** The API's limits for each rule, and the words around each field. */
const RULES: { key: RuleKey; min: number; max: number; label: string; unit: string; hint: string }[] = [
  {
    key: "refundHours",
    min: 0,
    max: 720,
    label: "Refunds stop this many hours before the start",
    unit: "hours",
    hint: "Customers can cancel for a full refund until then. Applies to every event at once, tickets already sold included. 0 lets them cancel right up to the start. Organisers can still choose no refunds.",
  },
  {
    key: "waitlistHours",
    min: 1,
    max: 48,
    label: "Hours to pay for seats from the waitlist",
    unit: "hours",
    hint: "When seats free up, the next person waiting gets this long to pay. Then the offer moves on.",
  },
  {
    key: "maxTicketTypes",
    min: 1,
    max: 10,
    label: "Ticket types per event",
    unit: "",
    hint: "Like General, VIP and Early bird. Checked when an organiser saves an event; events that already have more keep them until edited.",
  },
  {
    key: "maxQuestions",
    min: 0,
    max: 10,
    label: "Questions per ticket holder",
    unit: "",
    hint: "Extra questions an organiser can ask each person, like T-shirt size. 0 turns them off for new and edited events.",
  },
];

const rulesText = (rules: EventRules) => Object.fromEntries(RULES.map((f) => [f.key, String(rules[f.key])])) as Record<RuleKey, string>;
const plural = (n: number, unit: string) => (unit ? `${n} ${n === 1 ? unit.slice(0, -1) : unit}` : String(n));

/** Events only: the refund window, the waitlist's time to pay, and how much an organiser can add to one event. Same as the app. */
function EventRulesForm({ m, rules, onSaved }: { m: ModuleSettings; rules: EventRules; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [text, setText] = useState(() => rulesText(rules));
  const [busy, setBusy] = useState(false);

  const values = Object.fromEntries(RULES.map((f) => [f.key, wholeOf(text[f.key])])) as Record<RuleKey, number>;
  const errors = Object.fromEntries(
    RULES.map((f) => [f.key, values[f.key] >= f.min && values[f.key] <= f.max ? undefined : `Enter a whole number from ${f.min} to ${f.max}`]),
  ) as Record<RuleKey, string | undefined>;
  const invalid = RULES.some((f) => errors[f.key]);
  const changes = Object.fromEntries(RULES.filter((f) => values[f.key] !== rules[f.key]).map((f) => [f.key, values[f.key]])) as Partial<EventRules>;
  const changed = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, { eventRules: changes });
      onSaved(done);
      if (done.eventRules) setText(rulesText(done.eventRules));
      toast("Event rules saved.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.label}>Event rules</h3>
        <p className={styles.muted}>Every organiser&apos;s events follow these.</p>
      </div>
      {canManage ? (
        <div className={styles.group}>
          {RULES.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              inputMode="numeric"
              value={text[f.key]}
              onChange={(e) => whole((v) => setText((all) => ({ ...all, [f.key]: v })))(e.target.value)}
              suffix={f.unit || undefined}
              hint={errors[f.key] ? undefined : f.hint}
              error={errors[f.key]}
              maxLength={3}
            />
          ))}
          <div>
            <Button variant="secondary" disabled={invalid || !changed} loading={busy} onClick={() => void save()}>
              Save event rules
            </Button>
          </div>
        </div>
      ) : (
        <dl className={styles.facts}>
          {RULES.map((f) => (
            <Fact key={f.key} label={f.label} value={plural(rules[f.key], f.unit)} />
          ))}
        </dl>
      )}
    </>
  );
}

type CoachingRules = NonNullable<ModuleSettings["coachingRules"]>;
type CoachingKey = keyof CoachingRules;

/** The API's limits for each coaching rule. `rupees` fields are paise in the API and typed in rupees here. */
const COACHING_RULES: { key: CoachingKey; min: number; max: number; label: string; unit: string; hint: string; rupees?: boolean }[] = [
  {
    key: "certificatePercent",
    min: 1,
    max: 100,
    label: "Attendance for a certificate",
    unit: "%",
    hint: "When a batch ends, students who came to this share of its classes get a certificate. A course can set its own.",
  },
  {
    key: "minimumHours",
    min: 1,
    max: 168,
    label: "Minimum batch size is checked this many hours before the first class",
    unit: "hours",
    hint: "A batch short of its minimum then is cancelled and everyone refunded in full.",
  },
  { key: "maxBatchSize", min: 1, max: 1000, label: "Students per batch", unit: "", hint: "The most seats an institute can give one batch." },
  { key: "maxClasses", min: 1, max: 500, label: "Classes per batch", unit: "", hint: "Extra classes count too." },
  { key: "maxBatches", min: 1, max: 100, label: "Batches per course", unit: "", hint: "Batches running or still to start in one course." },
  { key: "maxDemoFee", min: 0, max: 10_000, label: "Most a demo class can cost", unit: "₹", hint: "0 means demo classes are free.", rupees: true },
  { key: "maxDemoSeats", min: 1, max: 50, label: "Demo students per class", unit: "", hint: "The most an institute can let into one class for a demo." },
  { key: "joinMinutes", min: 0, max: 120, label: "Online join link shows this many minutes before a class", unit: "minutes", hint: "Students see the meeting link from then until the class ends." },
];

const coachingText = (rules: CoachingRules) =>
  Object.fromEntries(COACHING_RULES.map((f) => [f.key, String(f.rupees ? rules[f.key] / 100 : rules[f.key])])) as Record<CoachingKey, string>;
const coachingFact = (f: (typeof COACHING_RULES)[number], value: number) =>
  f.rupees ? (value ? `₹${(value / 100).toLocaleString("en-IN")}` : "Free only") : f.unit === "%" ? `${value}%` : plural(value, f.unit);

/** Coaching only: certificates, the minimum-size check, limits per batch and course, demo classes and the join link. Same as the app. */
function CoachingRulesForm({ m, rules, onSaved }: { m: ModuleSettings; rules: CoachingRules; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [text, setText] = useState(() => coachingText(rules));
  const [busy, setBusy] = useState(false);

  const typed = Object.fromEntries(COACHING_RULES.map((f) => [f.key, wholeOf(text[f.key])])) as Record<CoachingKey, number>;
  const errors = Object.fromEntries(
    COACHING_RULES.map((f) => [f.key, typed[f.key] >= f.min && typed[f.key] <= f.max ? undefined : `Enter a whole number from ${f.min} to ${f.max.toLocaleString("en-IN")}`]),
  ) as Record<CoachingKey, string | undefined>;
  const invalid = COACHING_RULES.some((f) => errors[f.key]);
  const values = Object.fromEntries(COACHING_RULES.map((f) => [f.key, f.rupees ? typed[f.key] * 100 : typed[f.key]])) as Record<CoachingKey, number>;
  const changes = Object.fromEntries(COACHING_RULES.filter((f) => values[f.key] !== rules[f.key]).map((f) => [f.key, values[f.key]])) as Partial<CoachingRules>;
  const changed = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, { coachingRules: changes });
      onSaved(done);
      if (done.coachingRules) setText(coachingText(done.coachingRules));
      toast("Coaching rules saved.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.label}>Coaching rules</h3>
        <p className={styles.muted}>Every institute&apos;s courses follow these.</p>
      </div>
      {canManage ? (
        <div className={styles.group}>
          {COACHING_RULES.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              inputMode="numeric"
              value={text[f.key]}
              onChange={(e) => whole((v) => setText((all) => ({ ...all, [f.key]: v })))(e.target.value)}
              prefix={f.rupees ? "₹" : undefined}
              suffix={!f.rupees && f.unit ? f.unit : undefined}
              hint={errors[f.key] ? undefined : f.hint}
              error={errors[f.key]}
              maxLength={5}
            />
          ))}
          <div>
            <Button variant="secondary" disabled={invalid || !changed} loading={busy} onClick={() => void save()}>
              Save coaching rules
            </Button>
          </div>
        </div>
      ) : (
        <dl className={styles.facts}>
          {COACHING_RULES.map((f) => (
            <Fact key={f.key} label={f.label} value={coachingFact(f, rules[f.key])} />
          ))}
        </dl>
      )}
    </>
  );
}

type TurfRules = NonNullable<ModuleSettings["turfRules"]>;
type TurfKey = Exclude<keyof TurfRules, "slotLengths">;
type SlotLength = TurfRules["slotLengths"][number];
const SLOT_LENGTHS: { value: SlotLength; label: string }[] = [
  { value: 30, label: "30-minute slots" },
  { value: 60, label: "1-hour slots" },
  { value: 90, label: "1½-hour slots" },
];

/** The API's limits for each turf rule. */
const TURF_RULES: { key: TurfKey; min: number; max: number; label: string; unit: string; hint: string }[] = [
  { key: "refundFullHours", min: 0, max: 168, label: "New grounds: full refund from", unit: "hours", hint: "Hours before the slot. Owners can change it within the limits below." },
  { key: "refundHalfHours", min: 0, max: 168, label: "New grounds: part refund from", unit: "hours", hint: "Until the full-refund hours. The same number means no part refund." },
  { key: "halfPercent", min: 0, max: 100, label: "Part refund", unit: "%", hint: "The share refunded in the middle tier." },
  { key: "minFullHours", min: 0, max: 168, label: "Owners’ full-refund hours, at least", unit: "hours", hint: "A ground outside new limits is held to them from its next booking." },
  { key: "maxFullHours", min: 0, max: 168, label: "Owners’ full-refund hours, at most", unit: "hours", hint: "Bookings already made keep their rule." },
  { key: "maxRepeatWeeks", min: 1, max: 52, label: "Weekly repeat, at most", unit: "weeks", hint: "The first week included, all paid at once." },
  { key: "holdMinutes", min: 5, max: 60, label: "Slots held for checkout", unit: "minutes", hint: "Unpaid slots free up after this." },
  { key: "maxSlots", min: 1, max: 48, label: "Back-to-back slots in one booking", unit: "", hint: "The most a player can pick on one court and day." },
  { key: "bookAheadDays", min: 1, max: 180, label: "Players can book ahead", unit: "days", hint: "How far ahead the first slot can be." },
  { key: "maxGrounds", min: 1, max: 100, label: "Grounds per business", unit: "", hint: "Drafts count too." },
  { key: "maxCourts", min: 1, max: 100, label: "Courts per ground", unit: "", hint: "Paused courts count too." },
  { key: "maxAddOns", min: 0, max: 30, label: "Add-ons per court", unit: "", hint: "0 turns add-ons off for new changes." },
];

const turfText = (rules: TurfRules) => Object.fromEntries(TURF_RULES.map((f) => [f.key, String(rules[f.key])])) as Record<TurfKey, string>;
const turfFact = (f: (typeof TURF_RULES)[number], value: number) => (f.unit === "%" ? `${value}%` : plural(value, f.unit));

/** Sports and turf only: refund defaults and limits, weekly repeats, the checkout hold, slot lengths and limits per business. Same as the app. */
function TurfRulesForm({ m, rules, onSaved }: { m: ModuleSettings; rules: TurfRules; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [text, setText] = useState(() => turfText(rules));
  const [lengths, setLengths] = useState<SlotLength[]>(() => rules.slotLengths);
  const [busy, setBusy] = useState(false);

  const typed = Object.fromEntries(TURF_RULES.map((f) => [f.key, wholeOf(text[f.key])])) as Record<TurfKey, number>;
  const errors = Object.fromEntries(
    TURF_RULES.map((f) => [f.key, typed[f.key] >= f.min && typed[f.key] <= f.max ? undefined : `Enter a whole number from ${f.min} to ${f.max.toLocaleString("en-IN")}`]),
  ) as Record<TurfKey, string | undefined>;
  if (!errors.refundHalfHours && !errors.refundFullHours && typed.refundHalfHours > typed.refundFullHours) errors.refundHalfHours = "No more than the full-refund hours";
  if (!errors.maxFullHours && !errors.minFullHours && typed.maxFullHours < typed.minFullHours) errors.maxFullHours = "At least the lowest full-refund hours";
  const invalid = TURF_RULES.some((f) => errors[f.key]) || lengths.length === 0;
  const changes = Object.fromEntries(TURF_RULES.filter((f) => typed[f.key] !== rules[f.key]).map((f) => [f.key, typed[f.key]])) as Partial<TurfRules>;
  const sortedLengths = [...lengths].sort((a, b) => a - b);
  if (sortedLengths.join() !== [...rules.slotLengths].sort((a, b) => a - b).join()) changes.slotLengths = sortedLengths;
  const changed = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, { turfRules: changes });
      onSaved(done);
      if (done.turfRules) {
        setText(turfText(done.turfRules));
        setLengths(done.turfRules.slotLengths);
      }
      toast("Turf rules saved.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.label}>Sports and turf rules</h3>
        <p className={styles.muted}>Every ground follows these. Bookings already made keep the refund rule they were made with.</p>
      </div>
      {canManage ? (
        <div className={styles.group}>
          {TURF_RULES.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              inputMode="numeric"
              value={text[f.key]}
              onChange={(e) => whole((v) => setText((all) => ({ ...all, [f.key]: v })))(e.target.value)}
              suffix={f.unit || undefined}
              hint={errors[f.key] ? undefined : f.hint}
              error={errors[f.key]}
              maxLength={3}
            />
          ))}
          <div className={styles.group}>
            <span className={styles.label}>Slot lengths courts can use</span>
            {SLOT_LENGTHS.map((l) => (
              <Switch
                key={l.value}
                checked={lengths.includes(l.value)}
                onChange={(on) => setLengths((all) => (on ? [...all, l.value] : all.filter((x) => x !== l.value)))}
                description={lengths.length === 1 && lengths.includes(l.value) ? "Keep at least one" : undefined}
              >
                {l.label}
              </Switch>
            ))}
            <p className={styles.muted}>Courts already using a length you turn off keep it until their owner changes it.</p>
          </div>
          <div>
            <Button variant="secondary" disabled={invalid || !changed} loading={busy} onClick={() => void save()}>
              Save turf rules
            </Button>
          </div>
        </div>
      ) : (
        <dl className={styles.facts}>
          {TURF_RULES.map((f) => (
            <Fact key={f.key} label={f.label} value={turfFact(f, rules[f.key])} />
          ))}
          <Fact label="Slot lengths" value={SLOT_LENGTHS.filter((l) => rules.slotLengths.includes(l.value)).map((l) => l.label).join(", ")} />
        </dl>
      )}
    </>
  );
}

type ApptRules = NonNullable<ModuleSettings["salonRules"]>;
type ApptKey = keyof ApptRules;

/** The API's limits for each salon and clinic rule. */
const APPT_RULES: { key: ApptKey; min: number; max: number; label: string; unit: string; hint: string }[] = [
  { key: "refundFullHours", min: 0, max: 168, label: "New places: full refund from", unit: "hours", hint: "Hours before the appointment. Owners can change it within the limits below." },
  { key: "refundHalfHours", min: 0, max: 168, label: "New places: part refund from", unit: "hours", hint: "Until the full-refund hours. The same number means no part refund." },
  { key: "halfPercent", min: 0, max: 100, label: "Part refund", unit: "%", hint: "The share refunded in the middle tier." },
  { key: "minFullHours", min: 0, max: 168, label: "Owners’ full-refund hours, at least", unit: "hours", hint: "A place outside new limits is held to them from its next appointment." },
  { key: "maxFullHours", min: 0, max: 168, label: "Owners’ full-refund hours, at most", unit: "hours", hint: "Appointments already made keep their rule." },
  { key: "holdMinutes", min: 5, max: 60, label: "Time held for checkout", unit: "minutes", hint: "An unpaid appointment frees its time after this." },
  { key: "bookAheadDays", min: 1, max: 180, label: "Customers can book ahead", unit: "days", hint: "How far ahead an appointment can be." },
  { key: "leadMinutes", min: 0, max: 1440, label: "Soonest start", unit: "minutes", hint: "From now. 0 lets someone book a time that starts next." },
  { key: "maxServicesPerBooking", min: 1, max: 10, label: "Services in one appointment", unit: "", hint: "Done back to back by the same person." },
  { key: "maxBufferMinutes", min: 0, max: 120, label: "Gap after each appointment, at most", unit: "minutes", hint: "Owners pick theirs in quarter hours up to this." },
  { key: "maxPlaces", min: 1, max: 100, label: "Places per business", unit: "", hint: "Drafts count too." },
  { key: "maxServices", min: 1, max: 200, label: "Services per place", unit: "", hint: "Paused services count too." },
  { key: "maxStaff", min: 1, max: 200, label: "Staff per place", unit: "", hint: "Paused staff count too." },
];

const apptText = (rules: ApptRules) => Object.fromEntries(APPT_RULES.map((f) => [f.key, String(rules[f.key])])) as Record<ApptKey, string>;
const apptFact = (f: (typeof APPT_RULES)[number], value: number) => (f.unit === "%" ? `${value}%` : plural(value, f.unit));

/** Salons and clinics, each with their own: refund defaults and limits, the checkout hold, booking window and limits per business. */
function ApptRulesForm({ m, module, rules, onSaved }: { m: ModuleSettings; module: "salon" | "clinic"; rules: ApptRules; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [text, setText] = useState(() => apptText(rules));
  const [busy, setBusy] = useState(false);
  const name = module === "salon" ? "Salon" : "Clinic";

  const typed = Object.fromEntries(APPT_RULES.map((f) => [f.key, wholeOf(text[f.key])])) as Record<ApptKey, number>;
  const errors = Object.fromEntries(
    APPT_RULES.map((f) => [f.key, typed[f.key] >= f.min && typed[f.key] <= f.max ? undefined : `Enter a whole number from ${f.min} to ${f.max.toLocaleString("en-IN")}`]),
  ) as Record<ApptKey, string | undefined>;
  if (!errors.maxFullHours && !errors.minFullHours && typed.maxFullHours < typed.minFullHours) errors.maxFullHours = "At least the lowest full-refund hours";
  if (!errors.refundFullHours && !errors.minFullHours && !errors.maxFullHours && (typed.refundFullHours < typed.minFullHours || typed.refundFullHours > typed.maxFullHours)) {
    errors.refundFullHours = "Within the owners’ full-refund hours below";
  }
  if (!errors.refundHalfHours && !errors.refundFullHours && typed.refundHalfHours > typed.refundFullHours) errors.refundHalfHours = "No more than the full-refund hours";
  const invalid = APPT_RULES.some((f) => errors[f.key]);
  const changes = Object.fromEntries(APPT_RULES.filter((f) => typed[f.key] !== rules[f.key]).map((f) => [f.key, typed[f.key]])) as Partial<ApptRules>;
  const changed = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, module === "salon" ? { salonRules: changes } : { clinicRules: changes });
      onSaved(done);
      const saved = module === "salon" ? done.salonRules : done.clinicRules;
      if (saved) setText(apptText(saved));
      toast(`${name} rules saved.`, "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.label}>{module === "salon" ? "Salon and spa rules" : "Hospital and clinic rules"}</h3>
        <p className={styles.muted}>{`Every ${module} follows these. Appointments already made keep the refund rule they were made with.`}</p>
      </div>
      {canManage ? (
        <div className={styles.group}>
          {APPT_RULES.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              inputMode="numeric"
              value={text[f.key]}
              onChange={(e) => whole((v) => setText((all) => ({ ...all, [f.key]: v })))(e.target.value)}
              suffix={f.unit || undefined}
              hint={errors[f.key] ? undefined : f.hint}
              error={errors[f.key]}
              maxLength={4}
            />
          ))}
          <div>
            <Button variant="secondary" disabled={invalid || !changed} loading={busy} onClick={() => void save()}>
              {`Save ${module} rules`}
            </Button>
          </div>
        </div>
      ) : (
        <dl className={styles.facts}>
          {APPT_RULES.map((f) => (
            <Fact key={f.key} label={f.label} value={apptFact(f, rules[f.key])} />
          ))}
        </dl>
      )}
    </>
  );
}

type HallsRules = NonNullable<ModuleSettings["hallsRules"]>;
type HallsKey = keyof HallsRules;

/** The API's limits for each function hall rule. */
const HALLS_RULES: { key: HallsKey; min: number; max: number; label: string; unit: string; hint: string }[] = [
  { key: "advancePercent", min: 1, max: 100, label: "New venues: advance", unit: "%", hint: "Paid online when booking, the platform fee on top. Owners can change it within the limits below." },
  { key: "minAdvancePercent", min: 1, max: 100, label: "Owners’ advance, at least", unit: "%", hint: "A venue outside new limits is held to them from its next booking." },
  { key: "maxAdvancePercent", min: 1, max: 100, label: "Owners’ advance, at most", unit: "%", hint: "100 lets a venue take everything up front." },
  { key: "balanceDueDays", min: 0, max: 180, label: "New venues: balance due", unit: "days", hint: "Days before the event. Events sooner than this are paid in full up front." },
  { key: "minBalanceDueDays", min: 0, max: 180, label: "Owners’ balance due days, at least", unit: "days", hint: "Bookings already made keep their due date." },
  { key: "maxBalanceDueDays", min: 0, max: 180, label: "Owners’ balance due days, at most", unit: "days", hint: "" },
  { key: "refundFullDays", min: 0, max: 365, label: "New venues: full refund from", unit: "days", hint: "Days before the event. Owners can change it within the limits below." },
  { key: "refundHalfDays", min: 0, max: 365, label: "New venues: part refund from", unit: "days", hint: "Until the full-refund days. The same number means no part refund." },
  { key: "halfPercent", min: 0, max: 100, label: "Part refund", unit: "%", hint: "The share refunded in the middle tier." },
  { key: "minFullDays", min: 0, max: 365, label: "Owners’ full-refund days, at least", unit: "days", hint: "Bookings already made keep their rule." },
  { key: "maxFullDays", min: 0, max: 365, label: "Owners’ full-refund days, at most", unit: "days", hint: "" },
  { key: "holdMinutes", min: 5, max: 60, label: "Time held for checkout", unit: "minutes", hint: "An unpaid booking frees the hall after this." },
  { key: "bookAheadDays", min: 1, max: 730, label: "Customers can book ahead", unit: "days", hint: "How far ahead an event can be." },
  { key: "maxVenues", min: 1, max: 100, label: "Venues per business", unit: "", hint: "Drafts count too." },
  { key: "maxHalls", min: 1, max: 100, label: "Halls per venue", unit: "", hint: "Paused halls count too." },
  { key: "maxPackages", min: 1, max: 100, label: "Packages per venue", unit: "", hint: "Paused packages count too." },
  { key: "maxAddOns", min: 1, max: 100, label: "Add-ons per venue", unit: "", hint: "Paused add-ons count too." },
];

const hallsText = (rules: HallsRules) => Object.fromEntries(HALLS_RULES.map((f) => [f.key, String(rules[f.key])])) as Record<HallsKey, string>;
const hallsFact = (f: (typeof HALLS_RULES)[number], value: number) => (f.unit === "%" ? `${value}%` : plural(value, f.unit));

/** Function halls: the advance and balance due days, refund defaults and limits, the checkout hold, booking window and limits per venue. */
function HallsRulesForm({ m, rules, onSaved }: { m: ModuleSettings; rules: HallsRules; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [text, setText] = useState(() => hallsText(rules));
  const [busy, setBusy] = useState(false);

  const typed = Object.fromEntries(HALLS_RULES.map((f) => [f.key, wholeOf(text[f.key])])) as Record<HallsKey, number>;
  const errors = Object.fromEntries(
    HALLS_RULES.map((f) => [f.key, typed[f.key] >= f.min && typed[f.key] <= f.max ? undefined : `Enter a whole number from ${f.min} to ${f.max.toLocaleString("en-IN")}`]),
  ) as Record<HallsKey, string | undefined>;
  const within = (value: HallsKey, lo: HallsKey, hi: HallsKey, message: string) => {
    if (errors[value] || errors[lo] || errors[hi]) return;
    if (typed[hi] < typed[lo]) errors[hi] = "At least the lowest above";
    else if (typed[value] < typed[lo] || typed[value] > typed[hi]) errors[value] = message;
  };
  within("advancePercent", "minAdvancePercent", "maxAdvancePercent", "Within the owners’ advance below");
  within("balanceDueDays", "minBalanceDueDays", "maxBalanceDueDays", "Within the owners’ balance due days below");
  within("refundFullDays", "minFullDays", "maxFullDays", "Within the owners’ full-refund days below");
  if (!errors.refundHalfDays && !errors.refundFullDays && typed.refundHalfDays > typed.refundFullDays) errors.refundHalfDays = "No more than the full-refund days";
  const invalid = HALLS_RULES.some((f) => errors[f.key]);
  const changes = Object.fromEntries(HALLS_RULES.filter((f) => typed[f.key] !== rules[f.key]).map((f) => [f.key, typed[f.key]])) as Partial<HallsRules>;
  const changed = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, { hallsRules: changes });
      onSaved(done);
      if (done.hallsRules) setText(hallsText(done.hallsRules));
      toast("Function hall rules saved.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.label}>Function hall rules</h3>
        <p className={styles.muted}>Every venue follows these. Bookings already made keep the advance, due date and refund rule they were made with.</p>
      </div>
      {canManage ? (
        <div className={styles.group}>
          {HALLS_RULES.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              inputMode="numeric"
              value={text[f.key]}
              onChange={(e) => whole((v) => setText((all) => ({ ...all, [f.key]: v })))(e.target.value)}
              suffix={f.unit || undefined}
              hint={errors[f.key] ? undefined : f.hint || undefined}
              error={errors[f.key]}
              maxLength={4}
            />
          ))}
          <div>
            <Button variant="secondary" disabled={invalid || !changed} loading={busy} onClick={() => void save()}>
              Save function hall rules
            </Button>
          </div>
        </div>
      ) : (
        <dl className={styles.facts}>
          {HALLS_RULES.map((f) => (
            <Fact key={f.key} label={f.label} value={hallsFact(f, rules[f.key])} />
          ))}
        </dl>
      )}
    </>
  );
}

type GymRules = NonNullable<ModuleSettings["gymRules"]>;
type GymKey = Exclude<keyof GymRules, "reminderDays">;

/** The API's limits for each gym rule. */
const GYM_RULES: { key: GymKey; min: number; max: number; label: string; unit: string; hint: string }[] = [
  { key: "holdMinutes", min: 5, max: 60, label: "Time held for checkout", unit: "minutes", hint: "An unpaid membership is dropped after this." },
  { key: "startAheadDays", min: 0, max: 90, label: "Members can start ahead", unit: "days", hint: "How far from today a new membership can start. Renewals can start the day after the current one ends." },
  { key: "freezeLeadDays", min: 0, max: 14, label: "Freeze notice", unit: "days", hint: "A freeze starts at least this many days from the day it’s asked for. 0 lets it start today." },
  { key: "maxFreezeDays", min: 0, max: 180, label: "Freeze days per plan, at most", unit: "days", hint: "What owners can give with one month plan. Memberships bought keep theirs." },
  { key: "maxTrialDays", min: 1, max: 30, label: "Trial length, at most", unit: "days", hint: "One trial per member and gym." },
  { key: "maxGyms", min: 1, max: 100, label: "Gyms per business", unit: "", hint: "Drafts count too." },
  { key: "maxTrainers", min: 0, max: 100, label: "Trainers per gym", unit: "", hint: "Listed on the gym’s page." },
];

const gymText = (rules: GymRules) => ({
  ...(Object.fromEntries(GYM_RULES.map((f) => [f.key, String(rules[f.key])])) as Record<GymKey, string>),
  reminderDays: rules.reminderDays.join(", "),
});
const gymFact = (f: (typeof GYM_RULES)[number], value: number) => (f.unit ? plural(value, f.unit) : String(value));

/** "7, 1" as days, or null when it isn't up to 5 different whole numbers from 1 to 30. */
function reminderDaysOf(text: string): number[] | null {
  const parts = text
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length > 5 || parts.some((p) => !/^\d+$/.test(p))) return null;
  const days = parts.map(Number);
  if (days.some((d) => d < 1 || d > 30) || new Set(days).size !== days.length) return null;
  return days.sort((a, b) => b - a);
}

/** Gyms: the checkout hold, how far ahead a membership starts, freezes, trials, renewal reminders, and limits per business. */
function GymRulesForm({ m, rules, onSaved }: { m: ModuleSettings; rules: GymRules; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [text, setText] = useState(() => gymText(rules));
  const [busy, setBusy] = useState(false);

  const typed = Object.fromEntries(GYM_RULES.map((f) => [f.key, wholeOf(text[f.key])])) as Record<GymKey, number>;
  const errors = Object.fromEntries(
    GYM_RULES.map((f) => [f.key, typed[f.key] >= f.min && typed[f.key] <= f.max ? undefined : `Enter a whole number from ${f.min} to ${f.max.toLocaleString("en-IN")}`]),
  ) as Record<GymKey, string | undefined>;
  const reminders = reminderDaysOf(text.reminderDays);
  const remindersError = reminders ? undefined : "Up to 5 different days from 1 to 30, with commas between";
  const invalid = GYM_RULES.some((f) => errors[f.key]) || !reminders;
  const changes = Object.fromEntries(GYM_RULES.filter((f) => typed[f.key] !== rules[f.key]).map((f) => [f.key, typed[f.key]])) as Partial<GymRules>;
  if (reminders && reminders.join() !== [...rules.reminderDays].sort((a, b) => b - a).join()) changes.reminderDays = reminders;
  const changed = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, { gymRules: changes });
      onSaved(done);
      if (done.gymRules) setText(gymText(done.gymRules));
      toast("Gym rules saved.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.label}>Gym rules</h3>
        <p className={styles.muted}>Every gym follows these. Memberships bought keep their plan’s freeze days; plans outside new limits keep selling until the owner edits them.</p>
      </div>
      {canManage ? (
        <div className={styles.group}>
          {GYM_RULES.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              inputMode="numeric"
              value={text[f.key]}
              onChange={(e) => whole((v) => setText((all) => ({ ...all, [f.key]: v })))(e.target.value)}
              suffix={f.unit || undefined}
              hint={errors[f.key] ? undefined : f.hint || undefined}
              error={errors[f.key]}
              maxLength={4}
            />
          ))}
          <Input
            label="Renewal reminders"
            value={text.reminderDays}
            onChange={(e) => setText((all) => ({ ...all, reminderDays: e.target.value.replace(/[^\d,\s]/g, "") }))}
            suffix="days before"
            hint={remindersError ? undefined : "Members of month plans hear on these days before their plan ends, and once it has ended. Like “7, 1”; empty for none."}
            error={remindersError}
            maxLength={24}
          />
          <div>
            <Button variant="secondary" disabled={invalid || !changed} loading={busy} onClick={() => void save()}>
              Save gym rules
            </Button>
          </div>
        </div>
      ) : (
        <dl className={styles.facts}>
          {GYM_RULES.map((f) => (
            <Fact key={f.key} label={f.label} value={gymFact(f, rules[f.key])} />
          ))}
          <Fact label="Renewal reminders" value={rules.reminderDays.length ? `${rules.reminderDays.join(", ")} days before` : "None"} />
        </dl>
      )}
    </>
  );
}

type StaysRules = NonNullable<ModuleSettings["staysRules"]>;
type StaysKey = keyof StaysRules;

/** The API's limits for each stays rule. */
const STAYS_RULES: { key: StaysKey; min: number; max: number; label: string; unit: string; hint: string }[] = [
  { key: "refundDays", min: 0, max: 60, label: "New properties: full refund until", unit: "days", hint: "Days before move-in. Owners can only make it stricter." },
  { key: "maxRefundDays", min: 0, max: 60, label: "Owners’ refund days, at most", unit: "days", hint: "A property outside new limits is held to them from its next reservation." },
  { key: "objectionHours", min: 1, max: 168, label: "Tenant can object for", unit: "hours", hint: "After the owner marks Moved in. The owner is paid after this." },
  { key: "maxMonths", min: 1, max: 12, label: "Months paid with a reservation", unit: "months", hint: "PG and co-living, the first month included." },
  { key: "maxNights", min: 1, max: 90, label: "Nights in one hostel reservation", unit: "nights", hint: "The most a tenant can pick at once." },
  { key: "holdMinutes", min: 5, max: 60, label: "Beds held for checkout", unit: "minutes", hint: "Unpaid reservations free their beds after this." },
  { key: "bookAheadDays", min: 1, max: 180, label: "Tenants can reserve ahead", unit: "days", hint: "How far ahead move-in can be." },
  { key: "maxProperties", min: 1, max: 100, label: "Properties per business", unit: "", hint: "Drafts count too." },
  { key: "maxRooms", min: 1, max: 500, label: "Rooms per property", unit: "", hint: "Rooms marked full count too." },
  { key: "maxBeds", min: 1, max: 24, label: "Beds per room", unit: "", hint: "Shared rooms; a private room is one unit however many beds." },
];

const staysText = (rules: StaysRules) => Object.fromEntries(STAYS_RULES.map((f) => [f.key, String(rules[f.key])])) as Record<StaysKey, string>;

/** PG and hostels only: the refund rule and its limits, the objection window, months and nights, the checkout hold and limits per business. */
function StaysRulesForm({ m, rules, onSaved }: { m: ModuleSettings; rules: StaysRules; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [text, setText] = useState(() => staysText(rules));
  const [busy, setBusy] = useState(false);

  const typed = Object.fromEntries(STAYS_RULES.map((f) => [f.key, wholeOf(text[f.key])])) as Record<StaysKey, number>;
  const errors = Object.fromEntries(
    STAYS_RULES.map((f) => [f.key, typed[f.key] >= f.min && typed[f.key] <= f.max ? undefined : `Enter a whole number from ${f.min} to ${f.max.toLocaleString("en-IN")}`]),
  ) as Record<StaysKey, string | undefined>;
  if (!errors.refundDays && !errors.maxRefundDays && typed.maxRefundDays < typed.refundDays) errors.maxRefundDays = "At least the refund days for new properties";
  const invalid = STAYS_RULES.some((f) => errors[f.key]);
  const changes = Object.fromEntries(STAYS_RULES.filter((f) => typed[f.key] !== rules[f.key]).map((f) => [f.key, typed[f.key]])) as Partial<StaysRules>;
  const changed = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, { staysRules: changes });
      onSaved(done);
      if (done.staysRules) setText(staysText(done.staysRules));
      toast("PG and hostel rules saved.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.label}>PG and hostel rules</h3>
        <p className={styles.muted}>Every property follows these. Reservations already made keep the refund rule they were made with.</p>
      </div>
      {canManage ? (
        <div className={styles.group}>
          {STAYS_RULES.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              inputMode="numeric"
              value={text[f.key]}
              onChange={(e) => whole((v) => setText((all) => ({ ...all, [f.key]: v })))(e.target.value)}
              suffix={f.unit || undefined}
              hint={errors[f.key] ? undefined : f.hint}
              error={errors[f.key]}
              maxLength={3}
            />
          ))}
          <div>
            <Button variant="secondary" disabled={invalid || !changed} loading={busy} onClick={() => void save()}>
              Save PG and hostel rules
            </Button>
          </div>
        </div>
      ) : (
        <dl className={styles.facts}>
          {STAYS_RULES.map((f) => (
            <Fact key={f.key} label={f.label} value={plural(rules[f.key], f.unit)} />
          ))}
        </dl>
      )}
    </>
  );
}

type ShopRules = NonNullable<ModuleSettings["shopRules"]>;
type ShopKey = keyof ShopRules;

/** The API's limits for each local shop rule. */
const SHOP_RULES: { key: ShopKey; min: number; max: number; label: string; unit: string; hint: string }[] = [
  { key: "returnDays", min: 1, max: 30, label: "Returns can be asked for", unit: "days", hint: "After delivery, at shops that take returns. Orders made keep their days." },
  { key: "releaseHours", min: 1, max: 720, label: "Shop is paid after", unit: "hours", hint: "After delivery, or when the return window ends if that is later." },
  { key: "acceptHours", min: 1, max: 72, label: "Shop must accept within", unit: "hours", hint: "A paid order not accepted by then is cancelled and refunded in full." },
  { key: "holdMinutes", min: 5, max: 60, label: "Checkout works for", unit: "minutes", hint: "Stock is only taken once it’s paid." },
  { key: "maxOptions", min: 1, max: 2, label: "Options per product", unit: "", hint: "Like size and colour." },
  { key: "maxValues", min: 1, max: 30, label: "Values per option", unit: "", hint: "Like S, M, L and XL." },
  { key: "maxVariants", min: 1, max: 100, label: "Variants per product", unit: "", hint: "Each combination sold, like M in blue." },
  { key: "maxProducts", min: 1, max: 5000, label: "Products per shop", unit: "", hint: "Hidden ones count too." },
  { key: "maxLines", min: 1, max: 50, label: "Lines in one order", unit: "", hint: "Different variants in one cart." },
  { key: "maxQuantity", min: 1, max: 100, label: "Of one variant in an order", unit: "", hint: "The most a customer can add at once." },
];

const shopText = (rules: ShopRules) => Object.fromEntries(SHOP_RULES.map((f) => [f.key, String(rules[f.key])])) as Record<ShopKey, string>;

/** Local shops only: the return window, when shops are paid and must accept, the checkout hold and limits per product and order. */
function ShopRulesForm({ m, rules, onSaved }: { m: ModuleSettings; rules: ShopRules; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [text, setText] = useState(() => shopText(rules));
  const [busy, setBusy] = useState(false);

  const typed = Object.fromEntries(SHOP_RULES.map((f) => [f.key, wholeOf(text[f.key])])) as Record<ShopKey, number>;
  const errors = Object.fromEntries(
    SHOP_RULES.map((f) => [f.key, typed[f.key] >= f.min && typed[f.key] <= f.max ? undefined : `Enter a whole number from ${f.min} to ${f.max.toLocaleString("en-IN")}`]),
  ) as Record<ShopKey, string | undefined>;
  const invalid = SHOP_RULES.some((f) => errors[f.key]);
  const changes = Object.fromEntries(SHOP_RULES.filter((f) => typed[f.key] !== rules[f.key]).map((f) => [f.key, typed[f.key]])) as Partial<ShopRules>;
  const changed = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, { shopRules: changes });
      onSaved(done);
      if (done.shopRules) setText(shopText(done.shopRules));
      toast("Local shop rules saved.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.label}>Local shop rules</h3>
        <p className={styles.muted}>Every shop follows these. Orders already made keep their return days.</p>
      </div>
      {canManage ? (
        <div className={styles.group}>
          {SHOP_RULES.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              inputMode="numeric"
              value={text[f.key]}
              onChange={(e) => whole((v) => setText((all) => ({ ...all, [f.key]: v })))(e.target.value)}
              suffix={f.unit || undefined}
              hint={errors[f.key] ? undefined : f.hint}
              error={errors[f.key]}
              maxLength={4}
            />
          ))}
          <div>
            <Button variant="secondary" disabled={invalid || !changed} loading={busy} onClick={() => void save()}>
              Save local shop rules
            </Button>
          </div>
        </div>
      ) : (
        <dl className={styles.facts}>
          {SHOP_RULES.map((f) => (
            <Fact key={f.key} label={f.label} value={plural(rules[f.key], f.unit)} />
          ))}
        </dl>
      )}
    </>
  );
}

type GroceryRules = NonNullable<ModuleSettings["groceryRules"]>;
type GroceryKey = keyof GroceryRules;

/** The API's limits for each grocery rule. */
const GROCERY_RULES: { key: GroceryKey; min: number; max: number; label: string; unit: string; hint: string }[] = [
  { key: "returnDays", min: 1, max: 30, label: "Returns can be asked for", unit: "days", hint: "After delivery, at stores that take returns. Fresh food never. Orders made keep their days." },
  { key: "releaseHours", min: 1, max: 720, label: "Store is paid after", unit: "hours", hint: "After delivery, or when the return window ends if that is later." },
  { key: "acceptHours", min: 1, max: 72, label: "Store must accept within", unit: "hours", hint: "A paid order not accepted by then is cancelled and refunded in full." },
  { key: "holdMinutes", min: 5, max: 60, label: "Checkout works for", unit: "minutes", hint: "The delivery window’s place is held this long too." },
  { key: "slotDays", min: 1, max: 7, label: "Delivery windows can be picked", unit: "days", hint: "Today and the days after, in all." },
  { key: "maxSlots", min: 1, max: 200, label: "Delivery windows per store", unit: "", hint: "In the store’s week." },
  { key: "maxPacks", min: 1, max: 20, label: "Packs per product", unit: "", hint: "Sizes like 500 g and 1 kg." },
  { key: "maxProducts", min: 1, max: 10000, label: "Products per store", unit: "", hint: "Hidden ones count too." },
  { key: "maxLines", min: 1, max: 50, label: "Lines in one order", unit: "", hint: "Different packs in one cart." },
  { key: "maxQuantity", min: 1, max: 100, label: "Of one pack in an order", unit: "", hint: "The most a customer can add at once." },
];

const groceryText = (rules: GroceryRules) => Object.fromEntries(GROCERY_RULES.map((f) => [f.key, String(rules[f.key])])) as Record<GroceryKey, string>;

/** Groceries only: the return window, when stores are paid and must accept, the checkout hold, delivery windows and limits per product and order. */
function GroceryRulesForm({ m, rules, onSaved }: { m: ModuleSettings; rules: GroceryRules; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [text, setText] = useState(() => groceryText(rules));
  const [busy, setBusy] = useState(false);

  const typed = Object.fromEntries(GROCERY_RULES.map((f) => [f.key, wholeOf(text[f.key])])) as Record<GroceryKey, number>;
  const errors = Object.fromEntries(
    GROCERY_RULES.map((f) => [f.key, typed[f.key] >= f.min && typed[f.key] <= f.max ? undefined : `Enter a whole number from ${f.min} to ${f.max.toLocaleString("en-IN")}`]),
  ) as Record<GroceryKey, string | undefined>;
  const invalid = GROCERY_RULES.some((f) => errors[f.key]);
  const changes = Object.fromEntries(GROCERY_RULES.filter((f) => typed[f.key] !== rules[f.key]).map((f) => [f.key, typed[f.key]])) as Partial<GroceryRules>;
  const changed = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, { groceryRules: changes });
      onSaved(done);
      if (done.groceryRules) setText(groceryText(done.groceryRules));
      toast("Grocery rules saved.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.label}>Grocery rules</h3>
        <p className={styles.muted}>Every grocery store follows these. Orders already made keep their return days and delivery windows.</p>
      </div>
      {canManage ? (
        <div className={styles.group}>
          {GROCERY_RULES.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              inputMode="numeric"
              value={text[f.key]}
              onChange={(e) => whole((v) => setText((all) => ({ ...all, [f.key]: v })))(e.target.value)}
              suffix={f.unit || undefined}
              hint={errors[f.key] ? undefined : f.hint}
              error={errors[f.key]}
              maxLength={5}
            />
          ))}
          <div>
            <Button variant="secondary" disabled={invalid || !changed} loading={busy} onClick={() => void save()}>
              Save grocery rules
            </Button>
          </div>
        </div>
      ) : (
        <dl className={styles.facts}>
          {GROCERY_RULES.map((f) => (
            <Fact key={f.key} label={f.label} value={plural(rules[f.key], f.unit)} />
          ))}
        </dl>
      )}
    </>
  );
}

type GigsRules = NonNullable<ModuleSettings["gigsRules"]>;
type GigsKey = Exclude<keyof GigsRules, "categories" | "fileTypes">;
type FileType = GigsRules["fileTypes"][number];

/** The API's limits for each freelancer rule. `rupees` fields are paise in the API and typed in rupees here. */
const GIGS_RULES: { key: GigsKey; min: number; max: number; label: string; unit: string; hint: string; rupees?: boolean }[] = [
  { key: "acceptHours", min: 1, max: 72, label: "Freelancer must accept within", unit: "hours", hint: "A paid order not accepted by then is cancelled and refunded in full." },
  {
    key: "autoCompleteDays",
    min: 1,
    max: 30,
    label: "Completes by itself after delivery",
    unit: "days",
    hint: "If the customer doesn’t approve, ask for changes or report a problem by then, the freelancer is paid.",
  },
  { key: "quoteDays", min: 1, max: 30, label: "A custom offer can be paid for", unit: "days", hint: "From when it’s sent in the chat." },
  { key: "deliveryMaxMb", min: 1, max: 25, label: "Files in one delivery or brief", unit: "MB", hint: "Never more than 25." },
  { key: "fileDays", min: 1, max: 365, label: "Files are kept after an order ends", unit: "days", hint: "The order and its messages stay." },
  { key: "maxGigs", min: 1, max: 50, label: "Gigs per freelancer", unit: "", hint: "Drafts included." },
  { key: "maxPackages", min: 1, max: 3, label: "Packages per gig", unit: "", hint: "Basic, then Standard, then Premium." },
  { key: "minPrice", min: 1, max: 500_000, label: "Lowest price", unit: "₹", hint: "For a package or a custom offer.", rupees: true },
  { key: "maxPrice", min: 1, max: 500_000, label: "Highest price", unit: "₹", hint: "At least the lowest price.", rupees: true },
  { key: "minDays", min: 1, max: 365, label: "Fewest delivery days", unit: "days", hint: "For a package or a custom offer." },
  { key: "maxDays", min: 1, max: 365, label: "Most delivery days", unit: "days", hint: "At least the fewest." },
  { key: "maxRevisions", min: 0, max: 50, label: "Most revisions included", unit: "", hint: "0 turns revisions off for new and edited gigs." },
  {
    key: "maxPortfolio",
    min: 1,
    max: 30,
    label: "Portfolio photos and links",
    unit: "",
    hint: "Together, on one freelancer’s profile. Profiles that already have more keep them but can’t add more.",
  },
  { key: "maxGigPhotos", min: 1, max: 10, label: "Photos per gig", unit: "", hint: "Publishing needs at least one. Gigs that already have more keep them." },
  {
    key: "maxQuestions",
    min: 1,
    max: 10,
    label: "Questions per gig",
    unit: "",
    hint: "Asked when a customer orders. Gigs that already have more keep selling, and must fit when they’re next edited.",
  },
  { key: "maxFiles", min: 1, max: 20, label: "Files in one brief or delivery", unit: "", hint: "Together they still fit in the MB above." },
  { key: "maxLinks", min: 1, max: 20, label: "Links in one delivery", unit: "", hint: "Like a shared drive folder." },
  { key: "maxAnswer", min: 100, max: 2000, label: "Characters in one answer", unit: "characters", hint: "A customer’s answer to each of a gig’s questions." },
];
const sameTypes = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((t) => b.includes(t));

const gigsText = (rules: GigsRules) => Object.fromEntries(GIGS_RULES.map((f) => [f.key, String(f.rupees ? rules[f.key] / 100 : rules[f.key])])) as Record<GigsKey, string>;
const gigsFact = (f: (typeof GIGS_RULES)[number], value: number) =>
  f.rupees ? `₹${(value / 100).toLocaleString("en-IN")}` : f.unit === "MB" ? `${value} MB` : plural(value, f.unit);

/** Freelancers only: accepting, completing, offers, files, and the limits on gigs, prices, days, revisions, portfolios, questions, files and links. Same as the app. */
function GigsRulesForm({ m, rules, onSaved }: { m: ModuleSettings; rules: GigsRules; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [text, setText] = useState(() => gigsText(rules));
  const [types, setTypes] = useState<FileType[]>(() => rules.fileTypes);
  const typeOptions = [...new Set<FileType>([...FILE_TYPES, ...rules.fileTypes])];
  const [busy, setBusy] = useState(false);

  const typed = Object.fromEntries(GIGS_RULES.map((f) => [f.key, wholeOf(text[f.key])])) as Record<GigsKey, number>;
  const errors = Object.fromEntries(
    GIGS_RULES.map((f) => [f.key, typed[f.key] >= f.min && typed[f.key] <= f.max ? undefined : `Enter a whole number from ${f.min} to ${f.max.toLocaleString("en-IN")}`]),
  ) as Record<GigsKey, string | undefined>;
  const invalid = GIGS_RULES.some((f) => errors[f.key]) || types.length === 0;
  const values = Object.fromEntries(GIGS_RULES.map((f) => [f.key, f.rupees ? typed[f.key] * 100 : typed[f.key]])) as Record<GigsKey, number>;
  const changes = Object.fromEntries(GIGS_RULES.filter((f) => values[f.key] !== rules[f.key]).map((f) => [f.key, values[f.key]])) as Partial<Omit<GigsRules, "categories">>;
  if (!sameTypes(types, rules.fileTypes)) changes.fileTypes = typeOptions.filter((t) => types.includes(t));
  const changed = Object.keys(changes).length > 0;

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, { gigsRules: changes });
      onSaved(done);
      if (done.gigsRules) {
        setText(gigsText(done.gigsRules));
        setTypes(done.gigsRules.fileTypes);
      }
      toast("Freelancer rules saved.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.label}>Freelancer rules</h3>
        <p className={styles.muted}>Every freelancer’s gigs, offers and orders follow these. Orders already placed keep their package, price and days.</p>
      </div>
      {canManage ? (
        <div className={styles.group}>
          {GIGS_RULES.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              inputMode="numeric"
              value={text[f.key]}
              onChange={(e) => whole((v) => setText((all) => ({ ...all, [f.key]: v })))(e.target.value)}
              prefix={f.rupees ? "₹" : undefined}
              suffix={!f.rupees && f.unit ? f.unit : undefined}
              hint={errors[f.key] ? undefined : f.hint}
              error={errors[f.key]}
              maxLength={String(f.max).length}
            />
          ))}
          <div className={styles.group}>
            <span className={styles.label}>File types customers and freelancers can send</span>
            <div className={styles.picks}>
              {typeOptions.map((t) => {
                const on = types.includes(t);
                return (
                  <button key={t} type="button" className={styles.pick} aria-pressed={on} onClick={() => setTypes(on ? types.filter((x) => x !== t) : [...types, t])}>
                    {t.toUpperCase()}
                  </button>
                );
              })}
            </div>
            <p className={styles.muted}>{types.length ? "For briefs and deliveries. Files already sent stay." : "Pick at least one."}</p>
          </div>
          <div>
            <Button variant="secondary" disabled={invalid || !changed} loading={busy} onClick={() => void save()}>
              Save freelancer rules
            </Button>
          </div>
        </div>
      ) : (
        <dl className={styles.facts}>
          {GIGS_RULES.map((f) => (
            <Fact key={f.key} label={f.label} value={gigsFact(f, rules[f.key])} />
          ))}
          <Fact label="File types" value={rules.fileTypes.map((t) => t.toUpperCase()).join(", ")} />
        </dl>
      )}
    </>
  );
}

/** The freelancer categories: renaming, hiding and adding. Keys already used stay for ever, so none can be removed. Same as the app. */
function GigCategoriesForm({ m, rules, onSaved }: { m: ModuleSettings; rules: GigsRules; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const saved = rules.categories;
  const [list, setList] = useState<GigCategory[]>(() => saved.map((c) => ({ ...c })));
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState(false);
  const problem = categoriesProblem(list);
  const changed = categoriesChanged(list, saved);
  const savedKeys = saved.map((c) => c.key);
  const set = (key: string, patch: Partial<GigCategory>) => setList((all) => all.map((c) => (c.key === key ? { ...c, ...patch } : c)));

  const add = () => {
    const label = adding.trim();
    if (!label) return;
    setList((all) => [...all, { key: categoryKeyOf(label, all.map((c) => c.key)), label, hidden: false }]);
    setAdding("");
  };

  async function save() {
    setBusy(true);
    try {
      const done = await updateModule(m.module, { gigsRules: { categories: list.map((c) => ({ ...c, label: c.label.trim() })) } });
      onSaved(done);
      if (done.gigsRules) setList(done.gigsRules.categories.map((c) => ({ ...c })));
      toast("Freelancer categories saved.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  if (!canManage) {
    return (
      <>
        <h3 className={styles.label}>Freelancer categories</h3>
        <dl className={styles.facts}>
          {saved.map((c) => (
            <Fact key={c.key} label={c.label} value={c.hidden ? "Hidden" : "Showing"} />
          ))}
        </dl>
      </>
    );
  }

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.label}>Freelancer categories</h3>
        <p className={styles.muted}>What freelancers pick for their profile and gigs, and customers filter by. Hidden ones can’t be picked for new gigs; gigs already in one stay.</p>
      </div>
      <div className={styles.group}>
        {list.map((c) => (
          <div key={c.key} className={styles.toolbar}>
            <Input label={savedKeys.includes(c.key) ? c.key : `${c.key} (new)`} value={c.label} onChange={(e) => set(c.key, { label: e.target.value })} maxLength={40} />
            <Switch checked={c.hidden} onChange={(hidden) => set(c.key, { hidden })}>
              Hidden
            </Switch>
            {!savedKeys.includes(c.key) && (
              <Button variant="ghost" onClick={() => setList((all) => all.filter((x) => x.key !== c.key))}>
                Remove
              </Button>
            )}
          </div>
        ))}
        {list.length < MAX_CATEGORIES && (
          <form
            className={styles.toolbar}
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <Input label="New category" value={adding} onChange={(e) => setAdding(e.target.value)} maxLength={40} placeholder="Like “Voice overs”" />
            <Button type="submit" variant="ghost" disabled={!adding.trim()}>
              Add it
            </Button>
          </form>
        )}
        {changed && problem && (
          <p className={styles.note} data-tone="danger" role="alert">
            {problem}
          </p>
        )}
        <div>
          <Button variant="secondary" disabled={!changed || !!problem} loading={busy} onClick={() => void save()}>
            Save categories
          </Button>
        </div>
      </div>
    </>
  );
}

/** Whichever rules this module has: events, coaching, sports and turf, PG and hostels, local shops, groceries, freelancers (with their categories), salons, clinics, function halls or gyms. */
export function Rules({ m, onSaved }: { m: ModuleSettings; onSaved: (m: ModuleSettings) => void }) {
  if (
    !m.eventRules &&
    !m.coachingRules &&
    !m.turfRules &&
    !m.staysRules &&
    !m.shopRules &&
    !m.groceryRules &&
    !m.gigsRules &&
    !m.salonRules &&
    !m.clinicRules &&
    !m.hallsRules &&
    !m.gymRules
  )
    return null;
  return (
    <>
      <Card as="section" padding="lg" className={styles.page}>
        {m.eventRules && <EventRulesForm m={m} rules={m.eventRules} onSaved={onSaved} />}
        {m.coachingRules && <CoachingRulesForm m={m} rules={m.coachingRules} onSaved={onSaved} />}
        {m.turfRules && <TurfRulesForm m={m} rules={m.turfRules} onSaved={onSaved} />}
        {m.staysRules && <StaysRulesForm m={m} rules={m.staysRules} onSaved={onSaved} />}
        {m.shopRules && <ShopRulesForm m={m} rules={m.shopRules} onSaved={onSaved} />}
        {m.groceryRules && <GroceryRulesForm m={m} rules={m.groceryRules} onSaved={onSaved} />}
        {m.gigsRules && <GigsRulesForm m={m} rules={m.gigsRules} onSaved={onSaved} />}
        {m.salonRules && <ApptRulesForm m={m} module="salon" rules={m.salonRules} onSaved={onSaved} />}
        {m.clinicRules && <ApptRulesForm m={m} module="clinic" rules={m.clinicRules} onSaved={onSaved} />}
        {m.hallsRules && <HallsRulesForm m={m} rules={m.hallsRules} onSaved={onSaved} />}
        {m.gymRules && <GymRulesForm m={m} rules={m.gymRules} onSaved={onSaved} />}
      </Card>
      {m.gigsRules && (
        <Card as="section" padding="lg" className={styles.page}>
          <GigCategoriesForm m={m} rules={m.gigsRules} onSaved={onSaved} />
        </Card>
      )}
    </>
  );
}

/** A module's switches, then its commission and platform fee. Turning it off asks first. */
export function ModuleCore({ m, onSaved }: { m: ModuleSettings; onSaved: (m: ModuleSettings) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const [busy, setBusy] = useState<keyof ModulePatch | null>(null);
  const [commission, setCommission] = useState(percentOf(m.commissionBps));
  const [fee, setFee] = useState(rupeesOf(m.platformFee));
  const [turningOff, setTurningOff] = useState(false);
  const second = useSecondPerson();

  const bps = Math.round(Number(commission) * 100);
  const commissionValid = commission.trim() !== "" && Number.isFinite(bps) && bps >= 0 && bps <= 10000;
  const feePaise = Math.round(Number(fee) * 100);
  const feeValid = fee.trim() !== "" && Number.isFinite(feePaise) && feePaise >= 0 && feePaise <= MAX_FEE_RUPEES * 100;

  async function save(patch: ModulePatch) {
    setBusy(Object.keys(patch)[0] as keyof ModulePatch);
    try {
      const done = await updateModule(m.module, patch);
      onSaved(done);
      setCommission(percentOf(done.commissionBps));
      setFee(rupeesOf(done.platformFee));
      toast(`${MODULE_LABEL[m.module]} saved.`, "success");
    } catch (err) {
      if (second.needed(err, { kind: "module", target: m.module, change: patch })) return;
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(null);
    }
  }

  const locked = !canManage || busy !== null;

  return (
    <>
      {second.panel}
      <Card as="section" padding="lg" className={styles.page} aria-labelledby="module-switches">
        <h2 id="module-switches" className={styles.subtitle}>
          Switches
        </h2>
        <div className={styles.group}>
          <Switch
            checked={m.live}
            onChange={(live) => (live ? void save({ live }) : setTurningOff(true))}
            disabled={locked || turningOff}
            description="Off hides it everywhere, for everyone but its testers and Ruxstar staff."
          >
            Live
          </Switch>
          {turningOff && (
            <div className={styles.note}>
              <span className={styles.whoRow}>
                <strong>Turn {MODULE_LABEL[m.module]} off?</strong>
                <span className={styles.muted}>It&apos;s hidden everywhere at once, for everyone but its testers and Ruxstar staff. You can turn it back on any time.</span>
              </span>
              <div className={styles.actions}>
                <Button variant="ghost" disabled={busy === "live"} onClick={() => setTurningOff(false)}>
                  Cancel
                </Button>
                <Button variant="danger" loading={busy === "live"} onClick={() => void save({ live: false }).then(() => setTurningOff(false))}>
                  Turn off
                </Button>
              </div>
            </div>
          )}
          <Switch
            checked={m.signupsOpen}
            onChange={(signupsOpen) => save({ signupsOpen })}
            disabled={locked}
            description="Off keeps current vendors working but stops new ones joining."
          >
            New vendors can join
          </Switch>
          <Switch
            checked={m.deliveryEnabled}
            onChange={(deliveryEnabled) => save({ deliveryEnabled })}
            disabled={locked}
            description="Orders can be sent with a Ruxstar delivery partner."
          >
            Delivery
          </Switch>
          {m.gstinRequired !== null && (
            <Switch
              checked={m.gstinRequired}
              onChange={(gstinRequired) => save({ gstinRequired })}
              disabled={locked}
              description="New businesses need a verified GSTIN. Live ones without one stay live."
            >
              GSTIN needed to publish
            </Switch>
          )}
        </div>
      </Card>
      <Card as="section" padding="lg" className={styles.page} aria-labelledby="module-money">
        <h2 id="module-money" className={styles.subtitle}>
          Commission and fee
        </h2>
        <div className={styles.toolbar}>
          <Input
            label="Commission on each order"
            inputMode="decimal"
            suffix="%"
            value={commission}
            onChange={(e) => setCommission(e.target.value.replace(/[^\d.]/g, ""))}
            disabled={!canManage}
            error={commissionValid ? undefined : "Enter a number from 0 to 100"}
          />
          {canManage && (
            <Button
              variant="secondary"
              disabled={!commissionValid || bps === m.commissionBps || (busy !== null && busy !== "commissionBps")}
              loading={busy === "commissionBps"}
              onClick={() => save({ commissionBps: bps })}
            >
              Save commission
            </Button>
          )}
        </div>
        <div className={styles.toolbar}>
          <Input
            label="Platform fee the customer pays on each order"
            inputMode="decimal"
            prefix="₹"
            value={fee}
            onChange={(e) => setFee(e.target.value.replace(/[^\d.]/g, ""))}
            disabled={!canManage}
            hint="Added to the customer's total and kept by Ruxstar. 0 for none."
            error={feeValid ? undefined : `Enter an amount from 0 to ${MAX_FEE_RUPEES}`}
          />
          {canManage && (
            <Button
              variant="secondary"
              disabled={!feeValid || feePaise === m.platformFee || (busy !== null && busy !== "platformFee")}
              loading={busy === "platformFee"}
              onClick={() => save({ platformFee: feePaise })}
            >
              Save platform fee
            </Button>
          )}
        </div>
      </Card>
    </>
  );
}
