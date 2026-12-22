"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Icon, Input, Switch } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading, TextArea, Toggle } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import {
  addHall,
  addHallPhoto,
  removeHall,
  removeHallPhoto,
  updateHall,
  vendorVenue,
  type HallInput,
  type HallView,
  type SessionInput,
  type SessionName,
  type VendorVenue,
} from "@/lib/api/halls";
import { rupeesText } from "@/lib/api/vendor";
import { MAX_PHOTOS, MAX_PRICE, paiseOf, SESSION_LABEL, SESSIONS, vendorVenueHref } from "@/lib/halls";
import { shrinkPhoto } from "@/lib/photo";
import { ClockPick } from "./parts";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./halls.module.css";

const PHOTO_SIDE = 1440;
const PHOTO_ASPECT = 16 / 9;
const MAX_GUESTS = 100_000;

interface SessionDraft {
  on: boolean;
  start: string;
  end: string;
  price: string;
  weekendPrice: string;
}
interface Draft {
  name: string;
  description: string;
  seated: string;
  floating: string;
  sessions: Record<SessionName, SessionDraft>;
  live: boolean;
}

/** Where a new hall's sessions start: the usual morning, evening and whole-day times. */
const TIMES: Record<SessionName, { start: string; end: string }> = {
  morning: { start: "08:00", end: "15:00" },
  evening: { start: "17:00", end: "24:00" },
  full_day: { start: "08:00", end: "24:00" },
};

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);

function draftOf(hall?: HallView): Draft {
  const sessions = {} as Record<SessionName, SessionDraft>;
  for (const name of SESSIONS) {
    const s = hall?.sessions.find((x) => x.session === name);
    sessions[name] = s
      ? { on: true, start: s.start, end: s.end, price: rupeesText(s.price), weekendPrice: rupeesText(s.weekendPrice) }
      : { on: !hall && name !== "full_day", ...TIMES[name], price: "", weekendPrice: "" };
  }
  return {
    name: hall?.name ?? "",
    description: hall?.description ?? "",
    seated: hall ? String(hall.seated) : "",
    floating: hall ? String(hall.floating) : "",
    sessions,
    live: hall ? hall.status === "live" : true,
  };
}

const priceOk = (p: number | null) => p !== null && p >= 100 && p <= MAX_PRICE;

function errorsOf(d: Draft): Record<string, string> {
  const e: Record<string, string> = {};
  if (d.name.trim().length < 2) e.name = "At least 2 characters";
  const seated = whole(d.seated);
  const floating = whole(d.floating);
  if (seated === null || seated < 1 || seated > MAX_GUESTS) e.seated = `From 1 to ${MAX_GUESTS.toLocaleString("en-IN")}`;
  if (floating === null || floating < 1 || floating > MAX_GUESTS) e.floating = `From 1 to ${MAX_GUESTS.toLocaleString("en-IN")}`;
  else if (seated !== null && floating < seated) e.floating = "At least the seated capacity";
  for (const name of SESSIONS) {
    const s = d.sessions[name];
    if (!s.on) continue;
    if (s.end <= s.start) e[`${name}.end`] = "End after it starts";
    if (!priceOk(paiseOf(s.price))) e[`${name}.price`] = "From ₹1 to ₹5,00,000";
    if (s.weekendPrice.trim() && !priceOk(paiseOf(s.weekendPrice))) e[`${name}.weekendPrice`] = "From ₹1 to ₹5,00,000, or leave it empty";
  }
  if (!SESSIONS.some((n) => d.sessions[n].on)) e.sessions = "Offer at least one session";
  return e;
}

function inputOf(d: Draft): HallInput {
  const sessions: SessionInput[] = SESSIONS.filter((n) => d.sessions[n].on).map((n) => {
    const s = d.sessions[n];
    return { session: n, start: s.start, end: s.end, price: paiseOf(s.price) ?? 0, weekendPrice: s.weekendPrice.trim() ? paiseOf(s.weekendPrice) : null };
  });
  return {
    name: d.name.trim(),
    description: d.description.trim() || null,
    seated: Number(d.seated),
    floating: Number(d.floating),
    sessions,
    status: d.live ? "live" : "paused",
  };
}

function Photos({ venue, hall, onChanged }: { venue: VendorVenue; hall: HallView; onChanged: (v: VendorVenue) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const removed = venue.status === "removed";

  const run = async (name: string, action: () => Promise<VendorVenue>) => {
    setBusy(name);
    setFailure(null);
    try {
      onChanged(await action());
    } catch (err) {
      setFailure(err instanceof ApiError ? formError(err).message : "That file is not a photo we can read.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={vendor.field}>
      <span className={vendor.label}>Photos of this hall (optional)</span>
      <ul className={vendor.photos} aria-label="Photos of this hall">
        {hall.photos.map((photo, i) => (
          <li key={photo.id} className={vendor.photo}>
            <img src={photo.url} width={photo.width} height={photo.height} alt={`Photo ${i + 1}`} loading="lazy" decoding="async" />
            {!removed && (
              <button type="button" className={vendor.photoRemove} aria-label={`Remove photo ${i + 1}`} disabled={!!busy} onClick={() => void run(photo.id, () => removeHallPhoto(hall.id, photo.id))}>
                <Icon name="close" size={16} />
              </button>
            )}
          </li>
        ))}
        {!removed && hall.photos.length < MAX_PHOTOS && (
          <li>
            <button type="button" className={vendor.addPhoto} aria-label="Add a photo of this hall" disabled={busy === "photo"} onClick={() => file.current?.click()}>
              <Icon name={busy === "photo" ? "clock" : "plus"} size={28} />
            </button>
            <input
              ref={file}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const picked = e.target.files?.[0];
                e.target.value = "";
                if (picked) void run("photo", async () => addHallPhoto(hall.id, await shrinkPhoto(picked, PHOTO_SIDE, PHOTO_ASPECT)));
              }}
            />
          </li>
        )}
      </ul>
      <span className={vendor.faint}>{`Up to ${MAX_PHOTOS}. They show with the hall on the venue page.`}</span>
      {failure && (
        <p className={vendor.error} role="alert">
          {failure}
        </p>
      )}
    </div>
  );
}

function Form({ venue, hall, onChanged }: { venue: VendorVenue; hall?: HallView; onChanged: (v: VendorVenue) => void }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftOf(hall));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [removing, setRemoving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = errorsOf(draft);
  const err = (field: string) => (shown ? errors[field] : undefined);
  const back = vendorVenueHref(venue.id);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setSession = (name: SessionName, patch: Partial<SessionDraft>) => setDraft((d) => ({ ...d, sessions: { ...d.sessions, [name]: { ...d.sessions[name], ...patch } } }));

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) return;
    setBusy("save");
    setFailure(null);
    try {
      const body = inputOf(draft);
      if (hall) await updateHall(hall.id, body);
      else await addHall(venue.id, body, attempt.current);
      router.push(back);
    } catch (e) {
      setFailure(formError(e).message);
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!hall) return;
    setBusy("remove");
    setFailure(null);
    try {
      await removeHall(hall.id);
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
      <h1 className={vendor.title}>{hall ? `Edit ${hall.name}` : "Add a hall"}</h1>
      <form
        className={vendor.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Input label="Hall name" value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={80} placeholder="Like “Main hall” or “Rooftop lawn”" error={err("name")} />
        <TextArea label="About the hall (optional)" value={draft.description} onChange={(v) => set("description", v)} max={1000} placeholder="Floor, stage, seating style, what’s nearby inside the venue" />
        <div className={vendor.pair} data-even>
          <Input label="Seated guests" inputMode="numeric" value={draft.seated} onChange={(e) => set("seated", e.target.value.replace(/\D/g, "").slice(0, 6))} error={err("seated")} />
          <Input
            label="Floating guests"
            inputMode="numeric"
            value={draft.floating}
            onChange={(e) => set("floating", e.target.value.replace(/\D/g, "").slice(0, 6))}
            hint="Standing and moving about; the most a booking can bring"
            error={err("floating")}
          />
        </div>

        <div className={vendor.field}>
          <span className={vendor.label}>Sessions and prices</span>
          <p className={vendor.faint}>Morning takes the first half of the day, evening the second, and full day both. A booking of one blocks the ones it overlaps.</p>
          <ul className={styles.sessionRows}>
            {SESSIONS.map((name) => {
              const s = draft.sessions[name];
              return (
                <li key={name} data-off={!s.on || undefined}>
                  <div className={vendor.spread}>
                    <strong>{SESSION_LABEL[name]}</strong>
                    <Toggle checked={s.on} onChange={(on) => setSession(name, { on })} label={`Offer the ${SESSION_LABEL[name].toLowerCase()} session`} />
                  </div>
                  {s.on && (
                    <>
                      <div className={vendor.pair} data-even>
                        <ClockPick label="Starts" value={s.start} onChange={(start) => setSession(name, { start })} />
                        <ClockPick label="Ends" value={s.end} onChange={(end) => setSession(name, { end })} end error={err(`${name}.end`)} />
                      </div>
                      <div className={vendor.pair} data-even>
                        <Input label="Price (₹)" inputMode="decimal" value={s.price} onChange={(e) => setSession(name, { price: e.target.value })} error={err(`${name}.price`)} />
                        <Input
                          label="Weekend price (₹, optional)"
                          inputMode="decimal"
                          value={s.weekendPrice}
                          onChange={(e) => setSession(name, { weekendPrice: e.target.value })}
                          hint="Saturdays and Sundays"
                          error={err(`${name}.weekendPrice`)}
                        />
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {err("sessions") && (
            <p className={vendor.error} role="alert">
              {err("sessions")}
            </p>
          )}
          {hall && venue.upcoming > 0 && <p className={vendor.faint}>Bookings already made keep their price. A session with bookings to come can’t be dropped until they’re cancelled from the desk.</p>}
        </div>

        <div className={vendor.switches}>
          <Switch checked={draft.live} onChange={(v) => set("live", v)} description="Paused halls show on the venue page but can’t be booked. Bookings already made stay.">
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
            {hall ? "Save changes" : "Add hall"}
          </Button>
        </div>
      </form>

      {hall && <Photos venue={venue} hall={hall} onChanged={onChanged} />}

      {hall &&
        (removing ? (
          <section className={vendor.card}>
            <h2 className={vendor.section}>{`Remove ${hall.name}?`}</h2>
            <p className={vendor.muted}>Only a hall with no bookings still to come can be removed. Past bookings stay in your records.</p>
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
              Remove this hall
            </button>
          </div>
        ))}
    </div>
  );
}

/** Adding a hall to a venue, or changing `hallId`: capacity, sessions with their times and prices, photos, and pausing. */
export function HallForm({ venueId, hallId }: { venueId: string; hallId?: string }) {
  const venue = useLoad(() => vendorVenue(venueId), venueId);
  if (venue.data) {
    const hall = hallId ? venue.data.hallList.find((h) => h.id === hallId) : undefined;
    if (hallId && !hall)
      return (
        <Empty title="Hall not found">
          <p>It may have been removed.</p>
        </Empty>
      );
    return <Form key={hall?.id ?? "new"} venue={venue.data} hall={hall} onChanged={venue.setData} />;
  }
  if (venue.error) return <Failed error={venue.error} onRetry={venue.reload} />;
  return <Loading rows={4} />;
}
