"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Input, Switch } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { addAddOn, removeAddOn, updateAddOn, vendorVenue, type AddOnInput, type AddOnView, type VendorVenue } from "@/lib/api/halls";
import { rupeesText } from "@/lib/api/vendor";
import { MAX_ADD_ON_PRICE, paiseOf, vendorVenueHref } from "@/lib/halls";
import vendor from "@/components/vendor/vendor.module.css";

interface Draft {
  name: string;
  description: string;
  price: string;
  live: boolean;
}

const draftOf = (a?: AddOnView): Draft => ({ name: a?.name ?? "", description: a?.description ?? "", price: rupeesText(a?.price), live: a ? a.status === "live" : true });

function errorsOf(d: Draft): Record<string, string> {
  const e: Record<string, string> = {};
  if (d.name.trim().length < 2) e.name = "At least 2 characters";
  const price = paiseOf(d.price);
  if (price === null || price < 100 || price > MAX_ADD_ON_PRICE) e.price = "From ₹1 to ₹2,00,000";
  return e;
}

const inputOf = (d: Draft): AddOnInput => ({ name: d.name.trim(), description: d.description.trim() || null, price: paiseOf(d.price) ?? 0, status: d.live ? "live" : "paused" });

function Form({ venue, addOn }: { venue: VendorVenue; addOn?: AddOnView }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftOf(addOn));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [removing, setRemoving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = errorsOf(draft);
  const err = (field: string) => (shown ? errors[field] : undefined);
  const back = vendorVenueHref(venue.id);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) return;
    setBusy("save");
    setFailure(null);
    try {
      const body = inputOf(draft);
      if (addOn) await updateAddOn(addOn.id, body);
      else await addAddOn(venue.id, body, attempt.current);
      router.push(back);
    } catch (e) {
      setFailure(formError(e).message);
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!addOn) return;
    setBusy("remove");
    setFailure(null);
    try {
      await removeAddOn(addOn.id);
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
      <h1 className={vendor.title}>{addOn ? `Edit ${addOn.name}` : "Add an add-on"}</h1>
      <form
        className={vendor.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Input label="Name" value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={80} placeholder="Like “Flower decoration” or “DJ for the evening”" error={err("name")} />
        <TextArea label="What’s included (optional)" value={draft.description} onChange={(v) => set("description", v)} max={500} />
        <Input label="Price (₹)" inputMode="decimal" value={draft.price} onChange={(e) => set("price", e.target.value)} hint="Once per booking" error={err("price")} />
        <div className={vendor.switches}>
          <Switch checked={draft.live} onChange={(v) => set("live", v)} description="Paused add-ons show on the venue page but can’t be picked. Bookings already made keep them.">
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
            {addOn ? "Save changes" : "Add add-on"}
          </Button>
        </div>
      </form>

      {addOn &&
        (removing ? (
          <section className={vendor.card}>
            <h2 className={vendor.section}>{`Remove ${addOn.name}?`}</h2>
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
              Remove this add-on
            </button>
          </div>
        ))}
    </div>
  );
}

/** Adding an add-on to a venue, or changing `addOnId`: a name and a fixed price per booking. */
export function AddOnForm({ venueId, addOnId }: { venueId: string; addOnId?: string }) {
  const venue = useLoad(() => vendorVenue(venueId), venueId);
  if (venue.data) {
    const addOn = addOnId ? venue.data.addOns.find((a) => a.id === addOnId) : undefined;
    if (addOnId && !addOn)
      return (
        <Empty title="Add-on not found">
          <p>It may have been removed.</p>
        </Empty>
      );
    return <Form venue={venue.data} addOn={addOn} />;
  }
  if (venue.error) return <Failed error={venue.error} onRetry={venue.reload} />;
  return <Loading rows={4} />;
}
