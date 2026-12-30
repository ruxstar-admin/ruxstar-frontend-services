"use client";

import { Input, Segmented, Switch } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { rupeesText } from "@/lib/api/vendor";
import { money } from "@/lib/api/shops";
import type { OutsideRule, PackageView, RoyaltyBasis, ServiceInput, ServicePick, ServiceView } from "@/lib/api/halls";
import { BASIS_LABEL, bookedServiceText, MAIN_SERVICES, MAX_ADD_ON_PRICE, MORE_SERVICES, outsideText, paiseOf, ROYALTY_NOTE, servicePrice, venueServiceText } from "@/lib/halls";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import turf from "@/components/turf/turf.module.css";
import vendor from "@/components/vendor/vendor.module.css";

/** A key no other service here has. */
const nextKey = (list: ServiceDraft[]) => `new-${list.reduce((n, d) => Math.max(n, d.key.startsWith("new-") ? Number(d.key.slice(4)) : 0), 0) + 1}`;

export interface ServiceDraft {
  key: string;
  id?: string;
  name: string;
  /** Sound, DJ and decoration: always there, and only saved once answered. */
  main: boolean;
  description: string;
  price: string;
  outside: OutsideRule | null;
  royalty: string;
  basis: RoyaltyBasis;
  live: boolean;
}

const same = (a: string, b: string) => a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();
const blank = (name: string, main: boolean, key: string): ServiceDraft => ({ key, name, main, description: "", price: "", outside: null, royalty: "", basis: "event", live: true });

export function serviceDrafts(services: ServiceView[] = []): ServiceDraft[] {
  const draft = (s: ServiceView): ServiceDraft => ({
    key: s.id,
    id: s.id,
    name: s.name,
    main: MAIN_SERVICES.some((m) => same(m, s.name)),
    description: s.description ?? "",
    price: rupeesText(s.price),
    outside: s.outside,
    royalty: rupeesText(s.royalty),
    basis: s.basis ?? "event",
    live: s.status === "live",
  });
  const main = MAIN_SERVICES.map((name) => {
    const had = services.find((s) => same(s.name, name));
    return had ? draft(had) : blank(name, true, name);
  });
  return [...main, ...services.filter((s) => !MAIN_SERVICES.some((m) => same(m, s.name))).map(draft)];
}

/** Sound, DJ and decoration left untouched aren't part of the package yet. */
const used = (d: ServiceDraft) => !d.main || d.outside !== null || d.price.trim() !== "" || !!d.id;
const priceOk = (text: string) => {
  const p = paiseOf(text);
  return p !== null && p >= 100 && p <= MAX_ADD_ON_PRICE;
};

export function serviceErrors(list: ServiceDraft[]): Record<string, string> {
  const e: Record<string, string> = {};
  for (const [i, d] of list.entries()) {
    if (!used(d)) continue;
    if (d.name.trim().length < 2) e[`${d.key}.name`] = "Name the service";
    else if (list.findIndex((x) => same(x.name, d.name)) !== i) e[`${d.key}.name`] = "This service is in the package already";
    if (d.price.trim() && !priceOk(d.price)) e[`${d.key}.price`] = "From ₹1 to ₹2,00,000, or leave it empty";
    if (!d.outside) e[`${d.key}.outside`] = "Pick one";
    if (d.outside === "royalty" && !priceOk(d.royalty)) e[`${d.key}.royalty`] = "Enter the royalty, from ₹1 to ₹2,00,000";
  }
  return e;
}

export const serviceInputs = (list: ServiceDraft[]): ServiceInput[] =>
  list.filter(used).map((d) => ({
    ...(d.id ? { id: d.id } : {}),
    name: d.name.trim(),
    description: d.description.trim() || null,
    price: d.price.trim() ? paiseOf(d.price) : null,
    outside: d.outside ?? "not_allowed",
    royalty: d.outside === "royalty" ? paiseOf(d.royalty) : null,
    basis: d.outside === "royalty" ? d.basis : null,
    status: d.live ? "live" : "paused",
  }));

const RULES: { value: OutsideRule; label: string }[] = [
  { value: "not_allowed", label: "Not allowed" },
  { value: "free", label: "Allowed free" },
  { value: "royalty", label: "Allowed with royalty" },
];
const BASES: { value: RoyaltyBasis; label: string }[] = [
  { value: "event", label: "Per event" },
  { value: "session", label: "Per session" },
];

/** A package's services: may customers bring their own sound, DJ, decoration or anything else, and at what royalty. Same as the app. */
export function ServicesEditor({ list, onChange, error }: { list: ServiceDraft[]; onChange: (next: ServiceDraft[]) => void; error: (field: string) => string | undefined }) {
  const set = (key: string, patch: Partial<ServiceDraft>) => onChange(list.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const add = (name: string) => onChange([...list, blank(name, false, nextKey(list))]);
  const left = MORE_SERVICES.filter((m) => !list.some((d) => same(d.name, m)));
  const preview = Object.keys(serviceErrors(list)).length ? [] : serviceInputs(list).filter((s) => s.status === "live");
  return (
    <section className={vendor.field} aria-labelledby="services-title">
      <h2 id="services-title" className={vendor.section}>
        Outside services
      </h2>
      <p className={vendor.faint}>Say what you offer yourself, and whether customers may bring someone from outside. Bookings already made keep what they were booked with.</p>
      {list.map((d) => (
        <div key={d.key} className={vendor.card}>
          {d.main ? <strong>{d.name}</strong> : <Input label="Service" value={d.name} maxLength={80} onChange={(e) => set(d.key, { name: e.target.value })} error={error(`${d.key}.name`)} />}
          <div className={vendor.field}>
            <span className={vendor.label}>Outside provider</span>
            <Segmented label={`Outside provider for ${d.name || "this service"}`} options={RULES} value={d.outside} onChange={(outside) => set(d.key, { outside })} invalid={!!error(`${d.key}.outside`)} />
            {error(`${d.key}.outside`) && (
              <p className={vendor.error} role="alert">
                {error(`${d.key}.outside`)}
              </p>
            )}
          </div>
          {d.outside === "royalty" && (
            <div className={vendor.pair} data-even>
              <Input label="Royalty (₹)" inputMode="decimal" value={d.royalty} onChange={(e) => set(d.key, { royalty: e.target.value })} hint="Charged once per booking" error={error(`${d.key}.royalty`)} />
              <div className={vendor.field}>
                <span className={vendor.label}>The royalty is</span>
                <Segmented label="Royalty basis" options={BASES} value={d.basis} onChange={(basis) => set(d.key, { basis })} />
              </div>
            </div>
          )}
          <Input label="Your own price (₹, optional)" inputMode="decimal" value={d.price} onChange={(e) => set(d.key, { price: e.target.value })} hint="Leave empty if you don’t offer it" error={error(`${d.key}.price`)} />
          {(!d.main || d.description || d.price) && <TextArea label="Description (optional)" value={d.description} onChange={(description) => set(d.key, { description })} max={300} placeholder="What’s included" />}
          {used(d) && (
            <Switch checked={d.live} onChange={(live) => set(d.key, { live })} description="Turned off, customers don’t see it.">
              Show to customers
            </Switch>
          )}
          {!d.main && (
            <button type="button" className={vendor.link} data-muted onClick={() => onChange(list.filter((x) => x.key !== d.key))}>
              Remove this service
            </button>
          )}
        </div>
      ))}
      <span className={vendor.label}>Add service</span>
      <div className={shop.chips} role="group" aria-label="Add service">
        {left.map((name) => (
          <button key={name} type="button" className={shop.subChip} onClick={() => add(name)}>
            {name}
          </button>
        ))}
        <button type="button" className={shop.subChip} onClick={() => add("")}>
          Other
        </button>
      </div>
      {preview.length > 0 && (
        <div className={vendor.card}>
          <span className={vendor.label}>What customers see</span>
          <ServiceRules services={preview.map((s, i) => ({ id: String(i), name: s.name, description: s.description ?? null, price: s.price ?? null, outside: s.outside, royalty: s.royalty ?? null, basis: s.basis ?? null, status: "live" }))} />
        </div>
      )}
    </section>
  );
}

/** A package's services and what bringing your own costs. */
export function ServiceRules({ services }: { services: ServiceView[] }) {
  const live = services.filter((s) => s.status === "live");
  if (!live.length) return null;
  return (
    <ul className={turf.addOns}>
      {live.map((s) => (
        <li key={s.id}>
          <span className={turf.addOnText}>
            <strong>{s.name}</strong>
            {s.description && <span className={order.small}>{s.description}</span>}
            <span className={order.small}>{venueServiceText(s)}</span>
            <span className={order.small}>{outsideText(s)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Picking, for each service, the venue's own, your own, or neither. Never both. */
export function ServicePicker({ pkg, picks, onChange }: { pkg: PackageView; picks: ServicePick[]; onChange: (next: ServicePick[]) => void }) {
  const live = pkg.services.filter((s) => s.status === "live");
  if (!live.length) return null;
  const choose = (id: string, by: ServicePick["by"] | null) => onChange([...picks.filter((p) => p.id !== id), ...(by ? [{ id, by }] : [])]);
  return (
    <section className={order.section} aria-labelledby="services-title">
      <h2 id="services-title" className={order.overline}>
        Services
      </h2>
      {live.map((s) => {
        const by = picks.find((p) => p.id === s.id)?.by ?? null;
        return (
          <div key={s.id} className={order.panel}>
            <strong>{s.name}</strong>
            {s.description && <span className={order.small}>{s.description}</span>}
            <div className={shop.chips} role="radiogroup" aria-label={s.name}>
              <button type="button" role="radio" className={shop.subChip} aria-checked={by === null} onClick={() => choose(s.id, null)}>
                Don’t need it
              </button>
              {s.price !== null && (
                <button type="button" role="radio" className={shop.subChip} aria-checked={by === "venue"} onClick={() => choose(s.id, "venue")}>
                  {`The venue’s · ${money(s.price)}`}
                </button>
              )}
              <button type="button" role="radio" className={shop.subChip} aria-checked={by === "outside"} disabled={s.outside === "not_allowed"} onClick={() => choose(s.id, "outside")}>
                {s.outside === "royalty" ? `My own · ${money(s.royalty ?? 0)} royalty ${BASIS_LABEL[s.basis ?? "event"]}` : s.outside === "free" ? "My own · free" : "My own · not allowed"}
              </button>
            </div>
            {s.outside === "not_allowed" && <span className={order.faint}>{`This venue doesn’t allow someone from outside for ${s.name}.`}</span>}
          </div>
        );
      })}
      {live.some((s) => s.outside === "royalty") && <p className={order.faint}>{ROYALTY_NOTE}</p>}
    </section>
  );
}

/** The picks as lines of the bill. */
export const pickedServices = (pkg: PackageView | null, picks: ServicePick[]) =>
  (pkg?.services ?? []).flatMap((s) => {
    const by = picks.find((p) => p.id === s.id)?.by;
    return by ? [{ id: s.id, name: s.name, by, price: servicePrice(s, by), basis: by === "outside" && s.outside === "royalty" ? s.basis : null }] : [];
  });

/** Services as booked, for the customer's and the venue's booking pages. */
export function BookedServices({ services }: { services: { id: string; name: string; by: "venue" | "outside"; price: number; basis: RoyaltyBasis | null }[] }) {
  return (
    <>
      {services.map((s) => (
        <div key={s.id} className={order.row}>
          <span className={order.rowText}>
            <span className={order.rowTitle}>{bookedServiceText(s)}</span>
            {s.by === "outside" && <span className={order.faint}>The outside provider bills separately.</span>}
          </span>
          <span className={order.rowEnd}>{money(s.price)}</span>
        </div>
      ))}
    </>
  );
}
