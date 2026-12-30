"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Input, Switch } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { addStaff, removeStaff, updateStaff, vendorPlace, type ApptModule, type StaffInput, type StaffView, type VendorPlace } from "@/lib/api/appointments";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { capital, vendorPlaceHref, WORDS } from "@/lib/appointments";
import { HoursFields, hoursOf, weekDraftOf, weekErrors, type WeekDraft } from "./HoursFields";
import vendor from "@/components/vendor/vendor.module.css";

interface Draft {
  name: string;
  title: string;
  about: string;
  week: WeekDraft;
  seats: string;
  live: boolean;
}

const TITLE_HINT: Record<ApptModule, { label: string; placeholder: string }> = {
  salon: { label: "Role (optional)", placeholder: "Like “Senior stylist” or “Nail artist”" },
  clinic: { label: "Qualifications and speciality (optional)", placeholder: "Like “MBBS, MD · General physician”" },
};

/** A new stylist or doctor starts with the place's own hours. */
function draftOf(place: VendorPlace, person?: StaffView): Draft {
  return {
    name: person?.name ?? "",
    title: person?.title ?? "",
    about: person?.about ?? "",
    week: weekDraftOf(person?.hours ?? place.hours, { open: [], from: "10:00", to: "18:00" }),
    seats: String(person?.seats ?? 1),
    live: person ? person.status === "live" : true,
  };
}

function errorsOf(d: Draft): Record<string, string> {
  const e: Record<string, string> = weekErrors(d.week);
  if (d.name.trim().length < 2) e.name = "At least 2 characters";
  if (!/^\d+$/.test(d.seats) || Number(d.seats) < 1 || Number(d.seats) > 20) e.seats = "From 1 to 20";
  return e;
}

const inputOf = (d: Draft): StaffInput => ({
  name: d.name.trim(),
  title: d.title.trim() || null,
  about: d.about.trim() || null,
  hours: hoursOf(d.week),
  seats: Number(d.seats),
  status: d.live ? "live" : "paused",
});

function Form({ place, person }: { place: VendorPlace; person?: StaffView }) {
  const router = useRouter();
  const words = WORDS[place.module];
  const [draft, setDraft] = useState(() => draftOf(place, person));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [removing, setRemoving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = errorsOf(draft);
  const shownErrors = shown ? errors : {};
  const back = vendorPlaceHref(place.module, place.id);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) return;
    setBusy("save");
    setFailure(null);
    try {
      const body = inputOf(draft);
      if (person) await updateStaff(place.module, person.id, body);
      else await addStaff(place.module, place.id, body, attempt.current);
      router.push(back);
    } catch (e) {
      setFailure(formError(e).message);
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!person) return;
    setBusy("remove");
    setFailure(null);
    try {
      await removeStaff(place.module, person.id);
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
      <h1 className={vendor.title}>{person ? `Edit ${person.name}` : `Add a ${words.staff}`}</h1>
      <form
        className={vendor.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Input label="Name" value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={60} placeholder={place.module === "clinic" ? "Like “Dr. Anjali Rao”" : "Like “Priya”"} error={shownErrors.name} />
        <Input label={TITLE_HINT[place.module].label} value={draft.title} onChange={(e) => set("title", e.target.value)} maxLength={80} placeholder={TITLE_HINT[place.module].placeholder} />
        <TextArea
          label="About (optional)"
          value={draft.about}
          onChange={(v) => set("about", v)}
          max={500}
          placeholder={place.module === "clinic" ? "Experience, languages, what they treat" : "Experience, what they’re best at"}
        />
        <HoursFields label="Working hours" off="Day off" week={draft.week} errors={shownErrors} onChange={(week) => set("week", week)} />
        <p className={vendor.faint}>{`Only the part inside the ${words.place}’s open hours can be booked. Block time on the desk for a break or leave.`}</p>

        <Input
          label={`${capital(words.customer)}s at the same time`}
          inputMode="numeric"
          value={draft.seats}
          onChange={(e) => set("seats", e.target.value.replace(/\D/g, "").slice(0, 2))}
          hint={place.module === "salon" ? "Like 4 if 4 chairs or cabins can be used at once. Each time stays open until this many people book it." : "Usually 1. Each time stays open until this many people book it."}
          error={shownErrors.seats}
        />

        <div className={vendor.switches}>
          <Switch
            checked={draft.live}
            onChange={(v) => set("live", v)}
            description={`Paused ${words.staffs} show on the ${words.place} page but can’t be booked. Appointments already made stay.`}
          >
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
            {person ? "Save changes" : `Add ${words.staff}`}
          </Button>
        </div>
      </form>

      {person &&
        (removing ? (
          <section className={vendor.card}>
            <h2 className={vendor.section}>{`Remove ${person.name}?`}</h2>
            <p className={vendor.muted}>{`Only a ${words.staff} with no appointments still to come can be removed. Past appointments stay in your records.`}</p>
            <div className={vendor.actions}>
              <Button variant="danger" loading={busy === "remove"} onClick={() => void remove()}>
                Remove
              </Button>
              <Button variant="ghost" disabled={busy === "remove"} onClick={() => setRemoving(false)}>
                Keep them
              </Button>
            </div>
          </section>
        ) : (
          <div className={vendor.actions}>
            <button type="button" className={vendor.link} data-muted onClick={() => setRemoving(true)}>
              {`Remove this ${words.staff}`}
            </button>
          </div>
        ))}
    </div>
  );
}

/** Adding a stylist or doctor to a place, or changing `staffId`: name, title, about and working hours. */
export function StaffForm({ module, placeId, staffId }: { module: ApptModule; placeId: string; staffId?: string }) {
  const place = useLoad(() => vendorPlace(module, placeId), placeId);
  if (place.data) {
    const person = staffId ? place.data.staffList.find((s) => s.id === staffId) : undefined;
    if (staffId && !person)
      return (
        <Empty title={`${capital(WORDS[module].staff)} not found`}>
          <p>They may have been removed.</p>
        </Empty>
      );
    return <Form place={place.data} person={person} />;
  }
  if (place.error) return <Failed error={place.error} onRetry={place.reload} />;
  return <Loading rows={4} />;
}
