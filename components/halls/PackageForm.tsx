"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Input, Segmented, Switch } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { addPackage, removePackage, updatePackage, vendorVenue, type Food, type PackageInput, type PackageKind, type PackageView, type VendorVenue } from "@/lib/api/halls";
import { rupeesText } from "@/lib/api/vendor";
import { FOOD_LABEL, FOODS, KIND_LABEL, MAX_PLATE_PRICE, paiseOf, vendorVenueHref } from "@/lib/halls";
import { serviceDrafts, serviceErrors, serviceInputs, ServicesEditor, type ServiceDraft } from "./Services";
import vendor from "@/components/vendor/vendor.module.css";

interface Draft {
  kind: PackageKind;
  name: string;
  food: Food | null;
  platePrice: string;
  minPlates: string;
  menu: string;
  live: boolean;
  services: ServiceDraft[];
}

const KINDS: { value: PackageKind; label: string }[] = [
  { value: "catering", label: KIND_LABEL.catering },
  { value: "hall_only", label: KIND_LABEL.hall_only },
];

function draftOf(pkg?: PackageView): Draft {
  return {
    kind: pkg?.kind ?? "catering",
    name: pkg?.name ?? "",
    food: pkg?.food ?? null,
    platePrice: rupeesText(pkg?.platePrice),
    minPlates: pkg?.minPlates ? String(pkg.minPlates) : "",
    menu: pkg?.menu ?? "",
    live: pkg ? pkg.status === "live" : true,
    services: serviceDrafts(pkg?.services),
  };
}

function errorsOf(d: Draft): Record<string, string> {
  const e: Record<string, string> = serviceErrors(d.services);
  if (d.name.trim().length < 2) e.name = "At least 2 characters";
  if (d.kind === "catering") {
    const price = paiseOf(d.platePrice);
    if (price === null || price < 100 || price > MAX_PLATE_PRICE) e.platePrice = "From ₹1 to ₹10,000 a plate";
    if (!d.food) e.food = "Pick one";
    if (d.minPlates && !/^[1-9]\d{0,5}$/.test(d.minPlates)) e.minPlates = "A number, or leave it empty";
  }
  return e;
}

const inputOf = (d: Draft): PackageInput =>
  d.kind === "catering"
    ? {
        kind: "catering",
        name: d.name.trim(),
        food: d.food,
        platePrice: paiseOf(d.platePrice),
        minPlates: d.minPlates ? Number(d.minPlates) : null,
        menu: d.menu.trim() || null,
        status: d.live ? "live" : "paused",
        services: serviceInputs(d.services),
      }
    : { kind: "hall_only", name: d.name.trim(), food: null, platePrice: null, minPlates: null, menu: d.menu.trim() || null, status: d.live ? "live" : "paused", services: serviceInputs(d.services) };

function Form({ venue, pkg }: { venue: VendorVenue; pkg?: PackageView }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftOf(pkg));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [removing, setRemoving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = errorsOf(draft);
  const err = (field: string) => (shown ? errors[field] : undefined);
  const back = vendorVenueHref(venue.id);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const catering = draft.kind === "catering";

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) return;
    setBusy("save");
    setFailure(null);
    try {
      const body = inputOf(draft);
      if (pkg) await updatePackage(pkg.id, body);
      else await addPackage(venue.id, body, attempt.current);
      router.push(back);
    } catch (e) {
      setFailure(formError(e).message);
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!pkg) return;
    setBusy("remove");
    setFailure(null);
    try {
      await removePackage(pkg.id);
      router.replace(back);
    } catch (e) {
      setFailure(formError(e).message);
      setRemoving(false);
      setBusy(null);
    }
  };

  return (
    <div className={vendor.page}>
      <Back href={back}>{venue.name}</Back>
      <h1 className={vendor.title}>{pkg ? `Edit ${pkg.name}` : "Add a package"}</h1>
      <form
        className={vendor.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {!pkg && (
          <div className={vendor.field}>
            <span className={vendor.label}>Kind</span>
            <Segmented label="Kind" options={KINDS} value={draft.kind} onChange={(k) => set("kind", k)} />
            <p className={vendor.faint}>{catering ? "Food priced by the plate, on top of the hall’s session price." : "A named hall-only option, like “Hall with basic lighting”. Customers can always book just the hall."}</p>
          </div>
        )}
        <Input
          label="Name"
          value={draft.name}
          onChange={(e) => set("name", e.target.value)}
          maxLength={80}
          placeholder={catering ? "Like “South Indian veg thali”" : "Like “Hall with stage lighting”"}
          error={err("name")}
        />
        {catering && (
          <>
            <div className={vendor.field}>
              <span className={vendor.label}>Food</span>
              <Segmented label="Food" options={FOODS.map((f) => ({ value: f, label: FOOD_LABEL[f] }))} value={draft.food} onChange={(f) => set("food", f)} invalid={!!err("food")} />
              {err("food") && (
                <p className={vendor.error} role="alert">
                  {err("food")}
                </p>
              )}
            </div>
            <div className={vendor.pair} data-even>
              <Input label="Price per plate (₹)" inputMode="decimal" value={draft.platePrice} onChange={(e) => set("platePrice", e.target.value)} error={err("platePrice")} />
              <Input
                label="Fewest plates (optional)"
                inputMode="numeric"
                value={draft.minPlates}
                onChange={(e) => set("minPlates", e.target.value.replace(/\D/g, "").slice(0, 6))}
                hint="Charged even when fewer guests come"
                error={err("minPlates")}
              />
            </div>
          </>
        )}
        <TextArea label={catering ? "Menu (optional)" : "What’s included (optional)"} value={draft.menu} onChange={(v) => set("menu", v)} max={2000} placeholder={catering ? "Starters, mains, sweets, drinks" : undefined} />

        <ServicesEditor list={draft.services} onChange={(services) => set("services", services)} error={err} />

        <div className={vendor.switches}>
          <Switch checked={draft.live} onChange={(v) => set("live", v)} description="Paused packages show on the venue page but can’t be booked. Bookings already made keep it.">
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
            {pkg ? "Save changes" : "Add package"}
          </Button>
        </div>
      </form>

      {pkg &&
        (removing ? (
          <section className={vendor.card}>
            <h2 className={vendor.section}>{`Remove ${pkg.name}?`}</h2>
            <p className={vendor.muted}>Bookings already made keep it as it was booked.</p>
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
              Remove this package
            </button>
          </div>
        ))}
    </div>
  );
}

/** Adding a package to a venue, or changing `packageId`: the hall alone, or catering with food, a plate price, the fewest plates and the menu. */
export function PackageForm({ venueId, packageId }: { venueId: string; packageId?: string }) {
  const venue = useLoad(() => vendorVenue(venueId), venueId);
  if (venue.data) {
    const pkg = packageId ? venue.data.packages.find((p) => p.id === packageId) : undefined;
    if (packageId && !pkg)
      return (
        <Empty title="Package not found">
          <p>It may have been removed.</p>
        </Empty>
      );
    return <Form venue={venue.data} pkg={pkg} />;
  }
  if (venue.error) return <Failed error={venue.error} onRetry={venue.reload} />;
  return <Loading rows={4} />;
}
