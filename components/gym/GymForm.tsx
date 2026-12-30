"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Icon, Input, Switch } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading, TextArea, Toggle } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { HoursFields, hoursOf, weekDraftOf, weekErrors, type WeekDraft } from "@/components/appointments/HoursFields";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { createGym, gymRules, updateGym, vendorGym, type Facility, type GymInput, type GymRulesView, type PlanInput, type PlanKind, type Point, type VendorGym } from "@/lib/api/gym";
import { money } from "@/lib/api/shops";
import { getBusiness, type BusinessLocation } from "@/lib/api/vendor";
import { FACILITIES, FACILITY_LABEL, isMonthly, MAX_PRICE, paiseOf, PLAN_KINDS, PLAN_LABEL, plural, vendorGymHref } from "@/lib/gym";
import vendor from "@/components/vendor/vendor.module.css";
import halls from "@/components/halls/halls.module.css";

interface PlanDraft {
  on: boolean;
  price: string;
  freezeDays: string;
  days: string;
  /** Already on the gym: switching it off keeps it, not on sale, so a published gym keeps its plans. */
  saved: boolean;
}

interface TrainerDraft {
  key: string;
  name: string;
  speciality: string;
  about: string;
}

interface Draft {
  name: string;
  description: string;
  address: string;
  city: string;
  pincode: string;
  point: Point | null;
  facilities: Facility[];
  womenOnly: boolean;
  week: WeekDraft;
  plans: Record<PlanKind, PlanDraft>;
  trainers: TrainerDraft[];
}

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);
const rupees = (paise: number) => String(paise / 100);
const trainerKey = () => newIdempotencyKey();

/** A new gym starts at the business's address, open 6 am to 10 pm every day, with no plans on sale. */
function draftOf(gym?: VendorGym, at?: BusinessLocation | null): Draft {
  const street = at ? [at.doorNo, at.building, at.street, at.area].filter(Boolean).join(", ") : "";
  const plans = {} as Record<PlanKind, PlanDraft>;
  for (const kind of PLAN_KINDS) {
    const p = gym?.plans.find((x) => x.kind === kind);
    plans[kind] = p
      ? { on: p.enabled, price: rupees(p.price), freezeDays: String(p.freezeDays), days: String(p.days || 1), saved: true }
      : { on: false, price: "", freezeDays: "0", days: kind === "trial" ? "1" : "", saved: false };
  }
  return {
    name: gym?.name ?? "",
    description: gym?.description ?? "",
    address: gym?.venue.address ?? street,
    city: gym?.venue.city ?? at?.city ?? "",
    pincode: gym?.venue.pincode ?? at?.pincode ?? "",
    point: gym?.venue.point ?? null,
    facilities: (gym?.facilities.map((f) => f.key) ?? []).filter((k): k is Facility => (FACILITIES as string[]).includes(k)),
    womenOnly: gym?.womenOnly ?? false,
    week: weekDraftOf(gym?.hours, { open: [0, 1, 2, 3, 4, 5, 6], from: "06:00", to: "22:00" }),
    plans,
    trainers: (gym?.trainers ?? []).map((t) => ({ key: t.id, name: t.name, speciality: t.speciality ?? "", about: t.about ?? "" })),
  };
}

function errorsOf(d: Draft, rules: GymRulesView): Record<string, string> {
  const e: Record<string, string> = { ...weekErrors(d.week) };
  if (d.name.trim().length < 2) e.name = "At least 2 characters";
  if (d.address.trim().length < 5) e.address = "Street and area, so members find it";
  if (d.city.trim().length < 2) e.city = "The city";
  if (d.pincode.trim() && !/^[1-9]\d{5}$/.test(d.pincode.trim())) e.pincode = "6 digits, or leave it empty";
  for (const kind of PLAN_KINDS) {
    const p = d.plans[kind];
    if (!p.on && !p.saved) continue;
    const price = paiseOf(p.price);
    if (price === null || price > MAX_PRICE || (price < 100 && !(kind === "trial" && price === 0))) {
      e[`${kind}.price`] = kind === "trial" ? `0 for free, or ₹1 to ${money(MAX_PRICE)}` : `From ₹1 to ${money(MAX_PRICE)}`;
    }
    if (isMonthly(kind)) {
      const freeze = whole(p.freezeDays);
      if (freeze === null || freeze > rules.maxFreezeDays) e[`${kind}.freezeDays`] = `0 to ${rules.maxFreezeDays} days`;
    }
    if (kind === "trial") {
      const days = whole(p.days);
      if (days === null || days < 1 || days > rules.maxTrialDays) e[`${kind}.days`] = `1 to ${plural(rules.maxTrialDays, "day")}`;
    }
  }
  if (d.trainers.length > rules.maxTrainers) e.trainers = `Up to ${plural(rules.maxTrainers, "trainer")}`;
  d.trainers.forEach((t, i) => {
    if (t.name.trim().length < 2) e[`trainer${i}.name`] = "At least 2 characters";
  });
  return e;
}

function plansOf(d: Draft): PlanInput[] {
  return PLAN_KINDS.filter((kind) => d.plans[kind].on || d.plans[kind].saved).map((kind) => {
    const p = d.plans[kind];
    return {
      kind,
      price: paiseOf(p.price) ?? 0,
      enabled: p.on,
      ...(isMonthly(kind) ? { freezeDays: Number(p.freezeDays) } : {}),
      ...(kind === "trial" ? { days: Number(p.days) } : {}),
    };
  });
}

const inputOf = (d: Draft): GymInput => ({
  name: d.name.trim(),
  description: d.description.trim() || null,
  venue: { address: d.address.trim(), city: d.city.trim(), pincode: d.pincode.trim() || null, point: d.point },
  facilities: d.facilities,
  hours: hoursOf(d.week),
  womenOnly: d.womenOnly,
  trainers: d.trainers.map((t) => ({ name: t.name.trim(), speciality: t.speciality.trim() || null, about: t.about.trim() || null })),
  plans: plansOf(d),
});

function PlanRows({ draft, rules, err, onChange }: { draft: Draft; rules: GymRulesView; err: (field: string) => string | undefined; onChange: (kind: PlanKind, next: Partial<PlanDraft>) => void }) {
  return (
    <ul className={halls.sessionRows}>
      {PLAN_KINDS.map((kind) => {
        const p = draft.plans[kind];
        return (
          <li key={kind} data-off={!p.on || undefined}>
            <div className={vendor.spread}>
              <strong>{PLAN_LABEL[kind]}</strong>
              <Toggle checked={p.on} onChange={(on) => onChange(kind, { on })} label={`Sell the ${PLAN_LABEL[kind].toLowerCase()} plan`} />
            </div>
            {p.on && (
              <div className={vendor.pair} data-even>
                <Input
                  label={kind === "trial" ? "Price (₹, 0 for free)" : "Price (₹)"}
                  inputMode="decimal"
                  value={p.price}
                  onChange={(e) => onChange(kind, { price: e.target.value })}
                  error={err(`${kind}.price`)}
                />
                {isMonthly(kind) && (
                  <Input
                    label="Freeze days"
                    inputMode="numeric"
                    value={p.freezeDays}
                    onChange={(e) => onChange(kind, { freezeDays: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                    hint={`How long members can pause it, up to ${rules.maxFreezeDays}`}
                    error={err(`${kind}.freezeDays`)}
                  />
                )}
                {kind === "trial" && (
                  <Input
                    label="Days"
                    inputMode="numeric"
                    value={p.days}
                    onChange={(e) => onChange(kind, { days: e.target.value.replace(/\D/g, "").slice(0, 2) })}
                    hint={`Once per member, up to ${plural(rules.maxTrialDays, "day")}`}
                    error={err(`${kind}.days`)}
                  />
                )}
              </div>
            )}
            {!p.on && p.saved && <span className={vendor.faint}>Not on sale. Members who have it keep it.</span>}
          </li>
        );
      })}
    </ul>
  );
}

function TrainerRows({ draft, rules, err, onChange }: { draft: Draft; rules: GymRulesView; err: (field: string) => string | undefined; onChange: (next: TrainerDraft[]) => void }) {
  const update = (i: number, next: Partial<TrainerDraft>) => onChange(draft.trainers.map((t, j) => (j === i ? { ...t, ...next } : t)));
  return (
    <>
      {draft.trainers.length > 0 && (
        <ul className={halls.sessionRows}>
          {draft.trainers.map((t, i) => (
            <li key={t.key}>
              <div className={vendor.spread}>
                <strong>{t.name.trim() || `Trainer ${i + 1}`}</strong>
                <Button type="button" variant="ghost" icon={<Icon name="close" size={16} />} onClick={() => onChange(draft.trainers.filter((_, j) => j !== i))}>
                  Remove
                </Button>
              </div>
              <div className={vendor.pair} data-even>
                <Input label="Name" value={t.name} onChange={(e) => update(i, { name: e.target.value })} maxLength={60} error={err(`trainer${i}.name`)} />
                <Input label="Speciality (optional)" value={t.speciality} onChange={(e) => update(i, { speciality: e.target.value })} maxLength={80} placeholder="Like “Strength & conditioning”" />
              </div>
              <TextArea label="About (optional)" value={t.about} onChange={(about) => update(i, { about })} max={500} placeholder="Certifications, years training, what they’re good at" />
            </li>
          ))}
        </ul>
      )}
      {draft.trainers.length < rules.maxTrainers && (
        <div className={vendor.actions}>
          <Button type="button" variant="secondary" icon={<Icon name="plus" size={16} />} onClick={() => onChange([...draft.trainers, { key: trainerKey(), name: "", speciality: "", about: "" }])}>
            Add a trainer
          </Button>
        </div>
      )}
    </>
  );
}

function Form({ rules, gym, businessId, at }: { rules: GymRulesView; gym?: VendorGym; businessId?: string; at?: BusinessLocation | null }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftOf(gym, at));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = errorsOf(draft, rules);
  const err = (field: string) => (shown ? errors[field] : undefined);
  const back = gym ? vendorGymHref(gym.id) : `/vendor/businesses/${businessId}/gyms`;
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setPlan = (kind: PlanKind, next: Partial<PlanDraft>) => setDraft((d) => ({ ...d, plans: { ...d.plans, [kind]: { ...d.plans[kind], ...next } } }));
  const toggleFacility = (f: Facility) => set("facilities", draft.facilities.includes(f) ? draft.facilities.filter((x) => x !== f) : [...draft.facilities, f]);
  const onSale = PLAN_KINDS.some((k) => draft.plans[k].on);
  const members = gym ? gym.members.active + gym.members.upcoming : 0;

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        set("point", { lat: Math.round(p.coords.latitude * 1e6) / 1e6, lng: Math.round(p.coords.longitude * 1e6) / 1e6 });
        setLocating(false);
      },
      () => {
        setFailure("Couldn’t get your location. Allow location for this site, or leave the pin out.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) return;
    setBusy(true);
    setFailure(null);
    try {
      const body = inputOf(draft);
      if (gym) {
        await updateGym(gym.id, body);
        router.push(vendorGymHref(gym.id));
      } else {
        const created = await createGym(businessId!, body, attempt.current);
        router.replace(`${vendorGymHref(created.id)}?fresh=1`);
      }
    } catch (e) {
      setFailure(formError(e).message);
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
      setBusy(false);
    }
  };

  return (
    <div className={vendor.page}>
      <Back href={back}>{gym ? "Gym" : "Gyms"}</Back>
      <h1 className={vendor.title}>{gym ? "Edit gym" : "New gym"}</h1>
      <form
        className={vendor.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Input label="Gym name" value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={80} placeholder="Like “Iron Den Fitness, Madhapur”" error={err("name")} />
        <TextArea
          label="About the gym (optional)"
          value={draft.description}
          onChange={(v) => set("description", v)}
          max={2000}
          placeholder="The floor, equipment, classes, who it’s for, how to find the entrance"
        />
        <Input label="Address" value={draft.address} onChange={(e) => set("address", e.target.value)} maxLength={300} placeholder="Building, street, area" error={err("address")} />
        <div className={vendor.pair} data-even>
          <Input label="City" value={draft.city} onChange={(e) => set("city", e.target.value)} maxLength={60} autoComplete="address-level2" error={err("city")} />
          <Input
            label="PIN code (optional)"
            inputMode="numeric"
            value={draft.pincode}
            onChange={(e) => set("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))}
            autoComplete="postal-code"
            error={err("pincode")}
          />
        </div>
        <div className={vendor.field}>
          <span className={vendor.label}>Map pin (optional)</span>
          <p className={vendor.faint}>
            {draft.point
              ? `Pinned at ${draft.point.lat}, ${draft.point.lng}. Members get directions to it, and it shows up for “near me”.`
              : "Stand at the gym and pin it, so it shows up for people searching near them and directions go to the door."}
          </p>
          <div className={vendor.actions}>
            <Button type="button" variant="secondary" icon={<Icon name="locate" size={16} />} loading={locating} onClick={locate}>
              {draft.point ? "Pin again here" : "Pin where I am"}
            </Button>
            {draft.point && (
              <Button type="button" variant="ghost" onClick={() => set("point", null)}>
                Remove pin
              </Button>
            )}
          </div>
        </div>

        <div className={vendor.field}>
          <span className={vendor.label} id="facilities-label">
            At the gym
          </span>
          <div className={vendor.chips} role="group" aria-labelledby="facilities-label">
            {FACILITIES.map((f) => (
              <button key={f} type="button" className={vendor.chip} aria-pressed={draft.facilities.includes(f)} onClick={() => toggleFacility(f)}>
                {FACILITY_LABEL[f]}
              </button>
            ))}
          </div>
        </div>

        <div className={vendor.switches}>
          <Switch checked={draft.womenOnly} onChange={(v) => set("womenOnly", v)} description="Only women can join. It shows on the gym’s page and in search.">
            Women only
          </Switch>
        </div>

        <HoursFields label="Opening hours" off="Closed" week={draft.week} errors={shown ? errors : {}} onChange={(week) => set("week", week)} />

        <div className={vendor.field}>
          <span className={vendor.label}>Plans and prices</span>
          <p className={vendor.faint}>
            {`Members pay the whole plan up front, plus Ruxstar’s platform fee of ${money(rules.platformFee)} (none on a free trial). Month plans run by the calendar from the day they start.`}
          </p>
          <PlanRows draft={draft} rules={rules} err={err} onChange={setPlan} />
          {!onSale && <p className={vendor.faint}>Put at least one plan on sale before you publish.</p>}
          {members > 0 && <p className={vendor.faint}>New prices apply to memberships bought from now. Members keep what they paid for.</p>}
        </div>

        <div className={vendor.field}>
          <span className={vendor.label}>Trainers (optional)</span>
          <p className={vendor.faint}>Shown on the gym’s page in this order. Members can pick one, with training times, when they join.</p>
          <TrainerRows draft={draft} rules={rules} err={err} onChange={(trainers) => set("trainers", trainers)} />
          {err("trainers") && (
            <p className={vendor.error} role="alert">
              {err("trainers")}
            </p>
          )}
        </div>

        {failure && (
          <p className={vendor.error} role="alert">
            {failure}
          </p>
        )}
        {shown && Object.keys(errors).length > 0 && <p className={vendor.error}>Fix the fields marked above.</p>}
        {!gym && <p className={vendor.faint}>It’s saved as a draft. Add photos, then publish it from the next screen.</p>}
        <div className={vendor.actions}>
          <Button type="submit" size="lg" loading={busy}>
            {gym ? "Save changes" : "Save as draft"}
          </Button>
        </div>
      </form>
    </div>
  );
}

/** Making a gym for `businessId`, or changing `gymId`: details, address, facilities, hours, plans and trainers. */
export function GymForm(props: { businessId: string } | { gymId: string }) {
  const editing = "gymId" in props;
  const business = useLoad(() => (editing ? Promise.resolve(null) : getBusiness(props.businessId)), editing ? "" : props.businessId);
  const rules = useLoad(() => gymRules(), "gym");
  const gym = useLoad(() => (editing ? vendorGym(props.gymId) : Promise.resolve(null)), editing ? props.gymId : "new");
  const failed = business.error ?? rules.error ?? gym.error;
  if (!editing && business.data && business.data.module !== "gym") {
    return (
      <Empty title="Not a gym business">
        <p>Gyms are added to Gyms & fitness centres businesses.</p>
      </Empty>
    );
  }
  if (rules.data && (editing ? gym.data : business.data)) {
    return <Form rules={rules.data} gym={gym.data ?? undefined} businessId={editing ? undefined : props.businessId} at={business.data?.location} />;
  }
  if (failed)
    return (
      <Failed
        error={failed}
        onRetry={() => {
          business.reload();
          rules.reload();
          gym.reload();
        }}
      />
    );
  return <Loading rows={4} />;
}
