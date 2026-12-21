"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Input, Switch } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import {
  addService,
  listCategories,
  removeService,
  updateService,
  vendorPlace,
  type ApptModule,
  type Category,
  type ServiceInput,
  type ServiceView,
  type VendorPlace,
} from "@/lib/api/appointments";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { rupeesText } from "@/lib/api/vendor";
import { capital, minutesText, paiseOf, vendorPlaceHref, WORDS } from "@/lib/appointments";
import vendor from "@/components/vendor/vendor.module.css";

/** 15 minutes to 8 hours, as the API allows. */
const LENGTHS = Array.from({ length: 32 }, (_, i) => (i + 1) * 15);
/** ₹1,00,000, the API's highest price. */
const MAX_PRICE = 1_00_000_00;

interface Draft {
  name: string;
  description: string;
  category: string;
  minutes: number;
  price: string;
  /** Empty for everyone. */
  staffIds: string[];
  live: boolean;
}

function draftOf(service?: ServiceView): Draft {
  return {
    name: service?.name ?? "",
    description: service?.description ?? "",
    category: service?.category.key ?? "",
    minutes: service?.minutes ?? 30,
    price: rupeesText(service?.price),
    staffIds: service?.staffIds ?? [],
    live: service ? service.status === "live" : true,
  };
}

function errorsOf(d: Draft): Record<string, string> {
  const e: Record<string, string> = {};
  if (d.name.trim().length < 2) e.name = "At least 2 characters";
  if (!d.category) e.category = "Pick one";
  const price = paiseOf(d.price);
  if (price === null || price < 100 || price > MAX_PRICE) e.price = "From ₹1 to ₹1,00,000";
  return e;
}

const inputOf = (d: Draft): ServiceInput => ({
  name: d.name.trim(),
  description: d.description.trim() || null,
  category: d.category,
  minutes: d.minutes,
  price: paiseOf(d.price) ?? 0,
  staffIds: d.staffIds,
  status: d.live ? "live" : "paused",
});

function Form({ place, categories, service }: { place: VendorPlace; categories: Category[]; service?: ServiceView }) {
  const router = useRouter();
  const words = WORDS[place.module];
  const [draft, setDraft] = useState(() => draftOf(service));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [removing, setRemoving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = errorsOf(draft);
  const shownErrors = shown ? errors : {};
  const back = vendorPlaceHref(place.module, place.id);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const toggleStaff = (id: string) => set("staffIds", draft.staffIds.includes(id) ? draft.staffIds.filter((s) => s !== id) : [...draft.staffIds, id]);

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) return;
    setBusy("save");
    setFailure(null);
    try {
      const body = inputOf(draft);
      if (service) await updateService(place.module, service.id, body);
      else await addService(place.module, place.id, body, attempt.current);
      router.push(back);
    } catch (e) {
      setFailure(formError(e).message);
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!service) return;
    setBusy("remove");
    setFailure(null);
    try {
      await removeService(place.module, service.id);
      router.replace(back);
    } catch (e) {
      setFailure(formError(e).message);
      setRemoving(false);
      setBusy(null);
    }
  };

  return (
    <div className={vendor.page}>
      <Back href={back}>{place.name}</Back>
      <h1 className={vendor.title}>{service ? `Edit ${service.name}` : `Add a ${words.service}`}</h1>
      <form
        className={vendor.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Input
          label="Name"
          value={draft.name}
          onChange={(e) => set("name", e.target.value)}
          maxLength={80}
          placeholder={place.module === "clinic" ? "Like “General consultation” or “Follow-up visit”" : "Like “Haircut and blow-dry”"}
          error={shownErrors.name}
        />
        <TextArea label="What’s included (optional)" value={draft.description} onChange={(v) => set("description", v)} max={500} />

        <div className={vendor.field}>
          <span className={vendor.label} id="category-label">
            {place.module === "clinic" ? "Speciality" : "Category"}
          </span>
          <div className={vendor.chips} role="radiogroup" aria-labelledby="category-label">
            {categories.map((c) => (
              <button
                key={c.key}
                type="button"
                role="radio"
                className={vendor.chip}
                aria-checked={draft.category === c.key}
                aria-pressed={draft.category === c.key}
                onClick={() => set("category", c.key)}
              >
                {c.name}
              </button>
            ))}
          </div>
          {shownErrors.category && (
            <p className={vendor.error} role="alert">
              {shownErrors.category}
            </p>
          )}
        </div>

        <div className={vendor.pair} data-even>
          <div className={vendor.field}>
            <label className={vendor.label} htmlFor="length">
              How long it takes
            </label>
            <select id="length" className={vendor.select} value={draft.minutes} onChange={(e) => set("minutes", Number(e.target.value))}>
              {LENGTHS.map((m) => (
                <option key={m} value={m}>
                  {minutesText(m)}
                </option>
              ))}
            </select>
          </div>
          <Input label="Price (₹)" inputMode="decimal" value={draft.price} onChange={(e) => set("price", e.target.value)} error={shownErrors.price} />
        </div>

        <div className={vendor.field}>
          <span className={vendor.label} id="staff-label">
            {`Which ${words.staffs} do it`}
          </span>
          {place.staffList.length ? (
            <div className={vendor.chips} role="group" aria-labelledby="staff-label">
              {place.staffList.map((s) => (
                <button key={s.id} type="button" className={vendor.chip} aria-pressed={draft.staffIds.includes(s.id)} onClick={() => toggleStaff(s.id)}>
                  {s.name}
                </button>
              ))}
            </div>
          ) : null}
          <p className={vendor.faint}>{draft.staffIds.length ? `Only the ${words.staffs} picked can be booked for it.` : `None picked: every ${words.staff} does it.`}</p>
        </div>

        <div className={vendor.switches}>
          <Switch checked={draft.live} onChange={(v) => set("live", v)} description={`Paused ${words.services} show on the ${words.place} page but can’t be booked. Appointments already made stay.`}>
            Taking bookings
          </Switch>
        </div>

        {failure && (
          <p className={vendor.error} role="alert">
            {failure}
          </p>
        )}
        {shown && Object.keys(errors).length > 0 && <p className={vendor.error}>Fix the fields marked above.</p>}
        <div className={vendor.actions}>
          <Button type="submit" size="lg" loading={busy === "save"} disabled={busy === "remove"}>
            {service ? "Save changes" : `Add ${words.service}`}
          </Button>
        </div>
      </form>

      {service &&
        (removing ? (
          <section className={vendor.card}>
            <h2 className={vendor.section}>{`Remove ${service.name}?`}</h2>
            <p className={vendor.muted}>{`Only a ${words.service} with no appointments still to come can be removed. Past appointments stay in your records.`}</p>
            <div className={vendor.actions}>
              <Button variant="danger" loading={busy === "remove"} onClick={() => void remove()}>
                Remove
              </Button>
              <Button variant="ghost" disabled={busy === "remove"} onClick={() => setRemoving(false)}>
                Keep it
              </Button>
            </div>
          </section>
        ) : (
          <div className={vendor.actions}>
            <button type="button" className={vendor.link} data-muted onClick={() => setRemoving(true)}>
              {`Remove this ${words.service}`}
            </button>
          </div>
        ))}
    </div>
  );
}

/** Adding a service or consultation to a place, or changing `serviceId`: category, length, price and who does it. */
export function ServiceForm({ module, placeId, serviceId }: { module: ApptModule; placeId: string; serviceId?: string }) {
  const place = useLoad(() => vendorPlace(module, placeId), placeId);
  const categories = useLoad(() => listCategories(module), module);
  const failed = place.error ?? categories.error;
  if (place.data && categories.data) {
    const service = serviceId ? place.data.serviceList.find((s) => s.id === serviceId) : undefined;
    if (serviceId && !service)
      return (
        <Empty title={`${capital(WORDS[module].service)} not found`}>
          <p>It may have been removed.</p>
        </Empty>
      );
    return <Form place={place.data} categories={categories.data} service={service} />;
  }
  if (failed)
    return (
      <Failed
        error={failed}
        onRetry={() => {
          place.reload();
          categories.reload();
        }}
      />
    );
  return <Loading rows={4} />;
}
