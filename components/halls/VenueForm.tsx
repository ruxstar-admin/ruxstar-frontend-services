"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Icon, Input } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { createVenue, hallsRules, updateVenue, vendorVenue, type Amenity, type HallsRulesView, type Point, type VendorVenue, type VenueInput } from "@/lib/api/halls";
import { getBusiness, type BusinessLocation } from "@/lib/api/vendor";
import { AMENITIES, AMENITY_LABEL, plural, termsLine, vendorVenueHref } from "@/lib/halls";
import vendor from "@/components/vendor/vendor.module.css";

interface Draft {
  name: string;
  description: string;
  address: string;
  city: string;
  pincode: string;
  point: Point | null;
  amenities: Amenity[];
  advancePercent: string;
  balanceDueDays: string;
  fullDays: string;
  halfDays: string;
  /** Rupees; empty when included in the price, or no deposit. */
  electricity: string;
  cleaning: string;
  deposit: string;
}

/** Paise: ₹1 to ₹2,00,000, as the API allows. */
const EXTRA_MAX = 2_00_000_00;
const rupeesOf = (paise: number | null | undefined) => (paise ? String(paise / 100) : "");
const paiseOf = (text: string) => (text.trim() ? Math.round(Number(text) * 100) : null);
const extraOk = (text: string) => {
  const p = paiseOf(text);
  return p === null || (p >= 100 && p <= EXTRA_MAX);
};

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);

/** A new venue starts at the business's address and Ruxstar's default terms. */
function draftOf(rules: HallsRulesView, venue?: VendorVenue, at?: BusinessLocation | null): Draft {
  const street = at ? [at.doorNo, at.building, at.street, at.area].filter(Boolean).join(", ") : "";
  return {
    name: venue?.name ?? "",
    description: venue?.description ?? "",
    address: venue?.venue.address ?? street,
    city: venue?.venue.city ?? at?.city ?? "",
    pincode: venue?.venue.pincode ?? at?.pincode ?? "",
    point: venue?.venue.point ?? null,
    amenities: venue?.amenities ?? [],
    advancePercent: String(venue?.terms.advancePercent ?? rules.advancePercent),
    balanceDueDays: String(venue?.terms.balanceDueDays ?? rules.balanceDueDays),
    fullDays: String(venue?.refunds.fullDays ?? rules.refundFullDays),
    halfDays: String(venue?.refunds.halfDays ?? rules.refundHalfDays),
    electricity: rupeesOf(venue?.charges.electricity),
    cleaning: rupeesOf(venue?.charges.cleaning),
    deposit: rupeesOf(venue?.deposit),
  };
}

function errorsOf(d: Draft, rules: HallsRulesView): Record<string, string> {
  const e: Record<string, string> = {};
  if (d.name.trim().length < 2) e.name = "At least 2 characters";
  if (d.address.trim().length < 5) e.address = "Street and area, so customers find it";
  if (d.city.trim().length < 2) e.city = "The city";
  if (d.pincode.trim() && !/^[1-9]\d{5}$/.test(d.pincode.trim())) e.pincode = "6 digits, or leave it empty";
  const advance = whole(d.advancePercent);
  if (advance === null || advance < rules.minAdvancePercent || advance > rules.maxAdvancePercent) e.advancePercent = `From ${rules.minAdvancePercent}% to ${rules.maxAdvancePercent}%`;
  const due = whole(d.balanceDueDays);
  if (due === null || due < rules.minBalanceDueDays || due > rules.maxBalanceDueDays) e.balanceDueDays = `From ${rules.minBalanceDueDays} to ${rules.maxBalanceDueDays} days`;
  const full = whole(d.fullDays);
  const half = whole(d.halfDays);
  if (full === null || full < rules.minFullDays || full > rules.maxFullDays) e.fullDays = `From ${rules.minFullDays} to ${rules.maxFullDays} days`;
  if (half === null || (full !== null && half > full)) e.halfDays = "No more than the full refund days";
  for (const f of ["electricity", "cleaning", "deposit"] as const) if (!extraOk(d[f])) e[f] = "From ₹1 to ₹2,00,000, or leave it empty";
  return e;
}

const inputOf = (d: Draft): VenueInput => ({
  name: d.name.trim(),
  description: d.description.trim() || null,
  venue: { address: d.address.trim(), city: d.city.trim(), pincode: d.pincode.trim() || null, point: d.point },
  amenities: d.amenities,
  advancePercent: Number(d.advancePercent),
  balanceDueDays: Number(d.balanceDueDays),
  refunds: { fullDays: Number(d.fullDays), halfDays: Number(d.halfDays) },
  charges: { electricity: paiseOf(d.electricity), cleaning: paiseOf(d.cleaning) },
  deposit: paiseOf(d.deposit),
});

/** "Everything back from 30 days before the event, 50% from 7 days, nothing nearer." */
function refundPreview(full: number, half: number, halfPercent: number): string {
  if (half >= full || halfPercent === 0) return `Everything back from ${plural(full, "day")} before the event, nothing nearer.`;
  return `Everything back from ${plural(full, "day")} before the event, ${halfPercent}% from ${plural(half, "day")}, nothing nearer.`;
}

function Form({ rules, venue, businessId, at }: { rules: HallsRulesView; venue?: VendorVenue; businessId?: string; at?: BusinessLocation | null }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftOf(rules, venue, at));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = errorsOf(draft, rules);
  const err = (field: string) => (shown ? errors[field] : undefined);
  const back = venue ? vendorVenueHref(venue.id) : `/vendor/businesses/${businessId}/venues`;
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const toggleAmenity = (a: Amenity) => set("amenities", draft.amenities.includes(a) ? draft.amenities.filter((x) => x !== a) : [...draft.amenities, a]);
  const advance = whole(draft.advancePercent);
  const due = whole(draft.balanceDueDays);
  const full = whole(draft.fullDays);
  const half = whole(draft.halfDays);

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
      if (venue) {
        await updateVenue(venue.id, body);
        router.push(vendorVenueHref(venue.id));
      } else {
        const created = await createVenue(businessId!, body, attempt.current);
        router.replace(`${vendorVenueHref(created.id)}?fresh=1`);
      }
    } catch (e) {
      setFailure(formError(e).message);
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
      setBusy(false);
    }
  };

  return (
    <div className={vendor.page}>
      <Back href={back}>{venue ? "Venue" : "Venues"}</Back>
      <h1 className={vendor.title}>{venue ? "Edit venue" : "New venue"}</h1>
      <form
        className={vendor.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Input label="Venue name" value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={80} placeholder="Like “Sri Lakshmi Gardens, Kompally”" error={err("name")} />
        <TextArea
          label="About the venue (optional)"
          value={draft.description}
          onChange={(v) => set("description", v)}
          max={2000}
          placeholder="The occasions you host, parking, how to find the entrance"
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
            {draft.point ? `Pinned at ${draft.point.lat}, ${draft.point.lng}. Customers get directions to it.` : "Stand at the venue and pin it, so directions go to the gate."}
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
          <span className={vendor.label} id="amenities-label">
            At the venue
          </span>
          <div className={vendor.chips} role="group" aria-labelledby="amenities-label">
            {AMENITIES.map((a) => (
              <button key={a} type="button" className={vendor.chip} aria-pressed={draft.amenities.includes(a)} onClick={() => toggleAmenity(a)}>
                {AMENITY_LABEL[a]}
              </button>
            ))}
          </div>
        </div>

        <div className={vendor.field}>
          <span className={vendor.label}>Paying</span>
          <div className={vendor.pair} data-even>
            <Input
              label="Advance at booking (%)"
              inputMode="numeric"
              value={draft.advancePercent}
              onChange={(e) => set("advancePercent", e.target.value.replace(/\D/g, "").slice(0, 3))}
              hint="100 for the full amount up front"
              error={err("advancePercent")}
            />
            <Input
              label="Balance due (days before)"
              inputMode="numeric"
              value={draft.balanceDueDays}
              onChange={(e) => set("balanceDueDays", e.target.value.replace(/\D/g, "").slice(0, 3))}
              error={err("balanceDueDays")}
            />
          </div>
          {advance !== null && due !== null && <p className={vendor.faint}>{`Customers read: “${termsLine({ advancePercent: advance, balanceDueDays: due })}” The platform fee is paid with the advance.`}</p>}
        </div>

        <div className={vendor.field}>
          <span className={vendor.label}>Extra charges and deposit</span>
          <div className={vendor.pair} data-even>
            <Input
              label="Electricity (₹, optional)"
              inputMode="decimal"
              value={draft.electricity}
              onChange={(e) => set("electricity", e.target.value.replace(/[^\d.]/g, "").slice(0, 9))}
              hint="Empty when it’s in the hall’s price"
              error={err("electricity")}
            />
            <Input
              label="Cleaning (₹, optional)"
              inputMode="decimal"
              value={draft.cleaning}
              onChange={(e) => set("cleaning", e.target.value.replace(/[^\d.]/g, "").slice(0, 9))}
              hint="Empty when it’s in the hall’s price"
              error={err("cleaning")}
            />
          </div>
          <Input
            label="Refundable deposit (₹, optional)"
            inputMode="decimal"
            value={draft.deposit}
            onChange={(e) => set("deposit", e.target.value.replace(/[^\d.]/g, "").slice(0, 9))}
            error={err("deposit")}
          />
          <p className={vendor.faint}>
            Charges are added to every booking. The deposit is paid with the balance and Ruxstar holds it. It goes back 48 hours after the event, unless you report damage by then and Ruxstar agrees.
          </p>
        </div>

        <div className={vendor.field}>
          <span className={vendor.label}>Refunds when customers cancel</span>
          <div className={vendor.pair} data-even>
            <Input
              label="Full refund from (days before)"
              inputMode="numeric"
              value={draft.fullDays}
              onChange={(e) => set("fullDays", e.target.value.replace(/\D/g, "").slice(0, 3))}
              error={err("fullDays")}
            />
            <Input
              label={`${rules.halfPercent}% back from (days before)`}
              inputMode="numeric"
              value={draft.halfDays}
              onChange={(e) => set("halfDays", e.target.value.replace(/\D/g, "").slice(0, 3))}
              hint="The same as the full refund days for no part refund"
              error={err("halfDays")}
            />
          </div>
          {full !== null && half !== null && half <= full && (
            <p className={vendor.faint}>{`Customers read: “${refundPreview(full, half, rules.halfPercent)}” If you cancel, they get everything back.`}</p>
          )}
          {venue && venue.upcoming > 0 && <p className={vendor.faint}>Bookings already made keep the terms, charges, deposit and refund rule they were booked with.</p>}
        </div>

        {failure && (
          <p className={vendor.error} role="alert">
            {failure}
          </p>
        )}
        {shown && Object.keys(errors).length > 0 && <p className={vendor.error}>Fix the fields marked above.</p>}
        {!venue && <p className={vendor.faint}>It’s saved as a draft. Add photos, halls with session prices, packages and add-ons, then publish it from the next screen.</p>}
        <div className={vendor.actions}>
          <Button type="submit" size="lg" loading={busy}>
            {venue ? "Save changes" : "Save as draft"}
          </Button>
        </div>
      </form>
    </div>
  );
}

/** Making a venue for `businessId`, or changing `venueId`: name, address, amenities, the advance, when the balance is due, and refund days. */
export function VenueForm(props: { businessId: string } | { venueId: string }) {
  const editing = "venueId" in props;
  const business = useLoad(() => (editing ? Promise.resolve(null) : getBusiness(props.businessId)), editing ? "" : props.businessId);
  const rules = useLoad(() => hallsRules(), "halls");
  const venue = useLoad(() => (editing ? vendorVenue(props.venueId) : Promise.resolve(null)), editing ? props.venueId : "new");
  const failed = business.error ?? rules.error ?? venue.error;
  if (!editing && business.data && business.data.module !== "halls") {
    return (
      <Empty title="Not a function hall business">
        <p>Venues are added to Function halls & Banquets businesses.</p>
      </Empty>
    );
  }
  if (rules.data && (editing ? venue.data : business.data)) {
    return <Form rules={rules.data} venue={venue.data ?? undefined} businessId={editing ? undefined : props.businessId} at={business.data?.location} />;
  }
  if (failed)
    return (
      <Failed
        error={failed}
        onRetry={() => {
          business.reload();
          rules.reload();
          venue.reload();
        }}
      />
    );
  return <Loading rows={4} />;
}
