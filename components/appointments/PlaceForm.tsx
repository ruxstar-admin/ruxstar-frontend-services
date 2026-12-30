"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Icon, Input, Segmented } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import {
  apptRules,
  createPlace,
  updatePlace,
  vendorPlace,
  type Amenity,
  type ApptModule,
  type ApptRulesView,
  type Audience,
  type PlaceInput,
  type Point,
  type VendorPlace,
} from "@/lib/api/appointments";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { getBusiness, type BusinessLocation } from "@/lib/api/vendor";
import { AMENITIES, AMENITY_LABEL, AUDIENCE_LABEL, AUDIENCES, capital, isApptModule, minutesText, vendorPlaceHref, WORDS } from "@/lib/appointments";
import { groundTiers, refundLine } from "@/lib/turf";
import { HoursFields, hoursOf, weekDraftOf, weekErrors, type WeekDraft } from "./HoursFields";
import vendor from "@/components/vendor/vendor.module.css";

interface Draft {
  name: string;
  description: string;
  address: string;
  city: string;
  pincode: string;
  point: Point | null;
  amenities: Amenity[];
  week: WeekDraft;
  bufferMinutes: number;
  changeHours: 12 | 24 | null;
  fullHours: string;
  halfHours: string;
  audience: Audience | null;
  registration: string;
}

/** Where a new place's week starts: Monday to Saturday, the usual hours for its kind. */
const OPEN_HOURS: Record<ApptModule, { open: number[]; from: string; to: string }> = {
  salon: { open: [1, 2, 3, 4, 5, 6], from: "10:00", to: "20:00" },
  clinic: { open: [1, 2, 3, 4, 5, 6], from: "09:00", to: "18:00" },
};

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);

/** A new place starts at the business's address; most businesses have the one. */
function draftOf(module: ApptModule, rules: ApptRulesView, place?: VendorPlace, at?: BusinessLocation | null): Draft {
  const street = at ? [at.doorNo, at.building, at.street, at.area].filter(Boolean).join(", ") : "";
  return {
    name: place?.name ?? "",
    description: place?.description ?? "",
    address: place?.venue.address ?? street,
    city: place?.venue.city ?? at?.city ?? "",
    pincode: place?.venue.pincode ?? at?.pincode ?? "",
    point: place?.venue.point ?? null,
    amenities: place?.amenities ?? [],
    week: weekDraftOf(place?.hours, OPEN_HOURS[module]),
    bufferMinutes: place?.bufferMinutes ?? 0,
    changeHours: place?.changeHours ?? null,
    fullHours: String(place?.refunds.fullHours ?? rules.refundFullHours),
    halfHours: String(place?.refunds.halfHours ?? rules.refundHalfHours),
    audience: place?.audience ?? null,
    registration: place?.registration ?? "",
  };
}

function errorsOf(d: Draft, rules: ApptRulesView, module: ApptModule): Record<string, string> {
  const e: Record<string, string> = weekErrors(d.week);
  if (d.name.trim().length < 2) e.name = "At least 2 characters";
  if (d.address.trim().length < 5) e.address = `Street and area, so ${WORDS[module].customer}s find it`;
  if (d.city.trim().length < 2) e.city = "The city";
  if (d.pincode.trim() && !/^[1-9]\d{5}$/.test(d.pincode.trim())) e.pincode = "6 digits, or leave it empty";
  const reg = d.registration.trim();
  if (module === "clinic" && reg && (reg.length < 3 || reg.length > 60)) e.registration = "3 to 60 characters";
  const full = whole(d.fullHours);
  const half = whole(d.halfHours);
  if (full === null || full < rules.minFullHours || full > rules.maxFullHours) e.fullHours = `From ${rules.minFullHours} to ${rules.maxFullHours} hours`;
  if (half === null || (full !== null && half > full)) e.halfHours = "No more than the full refund hours";
  return e;
}

function inputOf(d: Draft, module: ApptModule): PlaceInput {
  return {
    name: d.name.trim(),
    description: d.description.trim() || null,
    venue: { address: d.address.trim(), city: d.city.trim(), pincode: d.pincode.trim() || null, point: d.point },
    amenities: d.amenities,
    hours: hoursOf(d.week),
    bufferMinutes: d.bufferMinutes,
    changeHours: d.changeHours,
    refunds: { fullHours: Number(d.fullHours), halfHours: Number(d.halfHours) },
    ...(module === "salon" ? { audience: d.audience } : { registration: d.registration.trim() || null }),
  };
}

function Form({
  module,
  rules,
  place,
  businessId,
  at,
}: {
  module: ApptModule;
  rules: ApptRulesView;
  place?: VendorPlace;
  businessId?: string;
  at?: BusinessLocation | null;
}) {
  const router = useRouter();
  const words = WORDS[module];
  const [draft, setDraft] = useState(() => draftOf(module, rules, place, at));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = errorsOf(draft, rules, module);
  const err = (field: string) => (shown ? errors[field] : undefined);
  const back = place ? vendorPlaceHref(module, place.id) : `/vendor/businesses/${businessId}/places`;
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const toggleAmenity = (a: Amenity) => set("amenities", draft.amenities.includes(a) ? draft.amenities.filter((x) => x !== a) : [...draft.amenities, a]);
  const full = whole(draft.fullHours);
  const half = whole(draft.halfHours);
  const buffers = Array.from({ length: Math.floor(rules.maxBufferMinutes / 15) + 1 }, (_, i) => i * 15);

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
      const body = inputOf(draft, module);
      if (place) {
        await updatePlace(module, place.id, body);
        router.push(vendorPlaceHref(module, place.id));
      } else {
        const created = await createPlace(module, businessId!, body, attempt.current);
        router.replace(`${vendorPlaceHref(module, created.id)}?fresh=1`);
      }
    } catch (e) {
      setFailure(formError(e).message);
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
      setBusy(false);
    }
  };

  return (
    <div className={vendor.page}>
      <Back href={back}>{place ? capital(words.place) : capital(words.places)}</Back>
      <h1 className={vendor.title}>{place ? `Edit ${words.place}` : `New ${words.place}`}</h1>
      <form
        className={vendor.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Input
          label={`${capital(words.place)} name`}
          value={draft.name}
          onChange={(e) => set("name", e.target.value)}
          maxLength={80}
          placeholder={module === "clinic" ? "Like “Sunrise Clinic, Kondapur”" : "Like “Glow Studio, Madhapur”"}
          error={err("name")}
        />
        <TextArea
          label={`About the ${words.place} (optional)`}
          value={draft.description}
          onChange={(v) => set("description", v)}
          max={2000}
          placeholder={module === "clinic" ? "Specialities, facilities, how to find the entrance" : "What you’re known for, the brands you use, how to find you"}
        />
        {module === "salon" && (
          <div className={vendor.field}>
            <span className={vendor.label}>Who it’s for</span>
            <Segmented label="Who it’s for" options={AUDIENCES.map((a) => ({ value: a, label: AUDIENCE_LABEL[a] }))} value={draft.audience} onChange={(a) => set("audience", a)} />
            <p className={vendor.faint}>Women’s and men’s searches also find unisex salons.</p>
          </div>
        )}
        {module === "clinic" && (
          <Input
            label="Registration number"
            value={draft.registration}
            onChange={(e) => set("registration", e.target.value)}
            maxLength={60}
            hint="Your clinic’s registration with the state. Needed before you can publish, and shown on the clinic’s page."
            error={err("registration")}
          />
        )}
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
            {draft.point ? `Pinned at ${draft.point.lat}, ${draft.point.lng}. ${capital(words.customer)}s get directions to it.` : `Stand at the ${words.place} and pin it, so directions go to the door.`}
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

        <HoursFields label="Open hours" off="Closed" week={draft.week} errors={shown ? errors : {}} onChange={(week) => set("week", week)} />
        {place && place.upcoming > 0 && <p className={vendor.faint}>Appointments already booked stay, even outside new hours.</p>}

        <div className={vendor.field}>
          <label className={vendor.label} htmlFor="buffer">
            Gap after each appointment
          </label>
          <select id="buffer" className={vendor.select} value={draft.bufferMinutes} onChange={(e) => set("bufferMinutes", Number(e.target.value))}>
            {buffers.map((m) => (
              <option key={m} value={m}>
                {m ? minutesText(m) : "No gap"}
              </option>
            ))}
          </select>
          <p className={vendor.faint}>{`Kept free after every appointment, for cleaning up or notes. The ${words.staff} can’t be booked then.`}</p>
        </div>

        <div className={vendor.field}>
          <span className={vendor.label} id="amenities-label">
            {`At the ${words.place}`}
          </span>
          <div className={vendor.chips} role="group" aria-labelledby="amenities-label">
            {AMENITIES[module].map((a) => (
              <button key={a} type="button" className={vendor.chip} aria-pressed={draft.amenities.includes(a)} onClick={() => toggleAmenity(a)}>
                {AMENITY_LABEL[a]}
              </button>
            ))}
          </div>
        </div>

        <div className={vendor.field}>
          <span className={vendor.label}>{`Refunds when ${words.customer}s cancel`}</span>
          <div className={vendor.pair} data-even>
            <Input
              label="Full refund from (hours before)"
              inputMode="numeric"
              value={draft.fullHours}
              onChange={(e) => set("fullHours", e.target.value.replace(/\D/g, "").slice(0, 3))}
              error={err("fullHours")}
            />
            <Input
              label={`${rules.halfPercent}% back from (hours before)`}
              inputMode="numeric"
              value={draft.halfHours}
              onChange={(e) => set("halfHours", e.target.value.replace(/\D/g, "").slice(0, 3))}
              hint="The same as the full refund hours for no part refund"
              error={err("halfHours")}
            />
          </div>
          {full !== null && half !== null && half <= full && (
            <p className={vendor.faint}>
              {`${capital(words.customer)}s read: “${refundLine(groundTiers({ fullHours: full, halfHours: half, halfPercent: rules.halfPercent }))}” If you cancel, they get everything back.`}
            </p>
          )}
          {place && place.upcoming > 0 && <p className={vendor.faint}>Appointments already booked keep the refund rule they were booked with.</p>}
        </div>

        <div className={vendor.field}>
          <span className={vendor.label}>{`Let ${words.customer}s change their time`}</span>
          <Segmented
            label="Time changes"
            options={[
              { value: "no", label: "Not allowed" },
              { value: "12", label: "Up to 12 hours before" },
              { value: "24", label: "Up to 24 hours before" },
            ]}
            value={draft.changeHours ? (String(draft.changeHours) as "12" | "24") : "no"}
            onChange={(v) => set("changeHours", v === "no" ? null : v === "12" ? 12 : 24)}
          />
          <p className={vendor.faint}>{`Once per appointment, with the same ${words.staff}, ${words.services} and price. Appointments already booked keep the rule they were booked with.`}</p>
        </div>

        {failure && (
          <p className={vendor.error} role="alert">
            {failure}
          </p>
        )}
        {shown && Object.keys(errors).length > 0 && <p className={vendor.error}>Fix the fields marked above.</p>}
        {!place && <p className={vendor.faint}>{`It’s saved as a draft. Add photos, ${words.staffs} and ${words.services}, then publish it from the next screen.`}</p>}
        <div className={vendor.actions}>
          <Button type="submit" size="lg" loading={busy}>
            {place ? "Save changes" : "Save as draft"}
          </Button>
        </div>
      </form>
    </div>
  );
}

/**
 * Making a salon or clinic for `businessId`, or changing `placeId`: name, venue, hours, the gap between appointments,
 * amenities, refund hours, and who a salon is for or a clinic's registration. A new place is a draft.
 */
export function PlaceForm(props: { businessId: string } | { module: ApptModule; placeId: string }) {
  const editing = "placeId" in props;
  const business = useLoad(() => (editing ? Promise.resolve(null) : getBusiness(props.businessId)), editing ? "" : props.businessId);
  const kind = editing ? props.module : business.data && isApptModule(business.data.module) ? business.data.module : null;
  const rules = useLoad(() => (kind ? apptRules(kind) : Promise.resolve(null)), kind ?? "");
  const place = useLoad(() => (editing ? vendorPlace(props.module, props.placeId) : Promise.resolve(null)), editing ? props.placeId : "new");
  const failed = business.error ?? rules.error ?? place.error;
  if (!editing && business.data && !kind) {
    return (
      <Empty title="Not a salon or clinic">
        <p>Salons and clinics are added to Salon & Spa or Hospitals & Clinics businesses.</p>
      </Empty>
    );
  }
  if (kind && rules.data && (!editing || place.data)) {
    return <Form module={kind} rules={rules.data} place={place.data ?? undefined} businessId={editing ? undefined : props.businessId} at={business.data?.location} />;
  }
  if (failed)
    return (
      <Failed
        error={failed}
        onRetry={() => {
          business.reload();
          rules.reload();
          place.reload();
        }}
      />
    );
  return <Loading rows={4} />;
}
