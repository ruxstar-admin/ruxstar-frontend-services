"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Tag, type IconName } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { addPlacePhoto, deletePlace, publishPlace, removePlacePhoto, vendorPlace, type ApptModule, type VendorPlace } from "@/lib/api/appointments";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { money } from "@/lib/api/shops";
import { AMENITY_LABEL, AUDIENCE_LABEL, capital, deskHref, hoursText, minutesText, PLACE_STATUS, placeHref, vendorPlaceHref, WORDS } from "@/lib/appointments";
import { shrinkPhoto } from "@/lib/photo";
import vendor from "@/components/vendor/vendor.module.css";
import events from "@/components/events/events.module.css";

/** Place photos show 16:9; the API keeps them within 1440 px and up to 8, the first being the cover. */
const PHOTO_SIDE = 1440;
const PHOTO_ASPECT = 16 / 9;
const MAX_PHOTOS = 8;

function Row({ href, icon, title, subtitle }: { href: string; icon: IconName; title: string; subtitle: string }) {
  return (
    <li>
      <Link href={href} className={vendor.row}>
        <Icon name={icon} size={20} />
        <span className={vendor.rowText}>
          <span className={vendor.rowTitle}>{title}</span>
          <span className={vendor.rowLine}>{subtitle}</span>
        </span>
        <Icon name="chevron-right" size={18} />
      </Link>
    </li>
  );
}

function Dashboard({
  module,
  place,
  setPlace,
  reload,
  fresh,
}: {
  module: ApptModule;
  place: VendorPlace;
  setPlace: (p: VendorPlace) => void;
  reload: () => void;
  fresh: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const publishKey = useRef(newIdempotencyKey());
  const words = WORDS[module];
  const status = PLACE_STATUS[place.status];
  const draft = place.status === "draft";
  const removed = place.status === "removed";
  const list = `/vendor/businesses/${place.business.id}/places`;
  const here = vendorPlaceHref(module, place.id);

  const run = async (name: string, action: () => Promise<VendorPlace>) => {
    setBusy(name);
    setFailure(null);
    try {
      setPlace(await action());
    } catch (err) {
      setFailure(err instanceof ApiError ? formError(err).message : "That file is not a photo we can read.");
      if (name === "publish" && !keepIdempotencyKey(err)) publishKey.current = newIdempotencyKey();
      reload();
    } finally {
      setBusy(null);
    }
  };

  const addPhoto = (picked: File) => void run("photo", async () => addPlacePhoto(module, place.id, await shrinkPhoto(picked, PHOTO_SIDE, PHOTO_ASPECT)));

  const remove = async () => {
    setBusy("delete");
    try {
      await deletePlace(module, place.id);
      router.replace(list);
    } catch (err) {
      setBusy(null);
      setDeleting(false);
      setFailure(formError(err).message);
    }
  };

  return (
    <div className={vendor.page}>
      <Back href={list}>{capital(words.places)}</Back>

      {fresh && draft && (
        <p className={vendor.note}>
          <Icon name="check" size={20} />
          <span>{`Saved as a draft. Add photos, a ${words.staff} and a ${words.service}, then publish.`}</span>
        </p>
      )}

      <div className={vendor.head}>
        <div className={vendor.identity}>
          <h1 className={vendor.title}>{place.name}</h1>
          <span className={vendor.muted}>{`${place.venue.address}, ${place.venue.city}`}</span>
          <span className={vendor.muted}>{hoursText(place.hours)}</span>
          <span className={vendor.muted}>{place.refundRule}</span>
          <span className={vendor.muted}>{place.changeHours ? `${capital(words.customer)}s can change their time once, up to ${place.changeHours} hours before.` : "Time changes aren’t allowed."}</span>
        </div>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>

      {place.removal && (
        <p className={vendor.note} data-tone="danger">
          <Icon name="alert" size={20} />
          <span>{`Ruxstar took this ${words.place} down: ${place.removal.reason} Every appointment still to come was refunded in full.`}</span>
        </p>
      )}

      <ul className={vendor.photos} aria-label="Photos">
        {place.photos.map((photo, i) => (
          <li key={photo.id} className={vendor.photo}>
            <img src={photo.url} width={photo.width} height={photo.height} alt={i === 0 ? "Cover photo" : `Photo ${i + 1}`} loading="lazy" decoding="async" />
            {i === 0 && <span className={vendor.coverTag}>Cover</span>}
            {!removed && (
              <button
                type="button"
                className={vendor.photoRemove}
                aria-label={`Remove photo ${i + 1}`}
                disabled={!!busy}
                onClick={() => void run(photo.id, () => removePlacePhoto(module, place.id, photo.id))}
              >
                <Icon name="close" size={16} />
              </button>
            )}
          </li>
        ))}
        {!removed && place.photos.length < MAX_PHOTOS && (
          <li>
            <button type="button" className={vendor.addPhoto} aria-label="Add a photo" disabled={busy === "photo"} onClick={() => file.current?.click()}>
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
                if (picked) addPhoto(picked);
              }}
            />
          </li>
        )}
      </ul>
      <span className={vendor.faint}>{`Up to ${MAX_PHOTOS} photos. The first is the cover.`}</span>

      {draft && place.missing.length > 0 && (
        <div className={vendor.note}>
          <Icon name="info" size={20} />
          <div>
            <strong>Before you can publish</strong>
            <ul className={events.qList}>
              {place.missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {failure && (
        <p className={vendor.error} role="alert">
          {failure}
        </p>
      )}

      {draft && (
        <div className={vendor.actions}>
          <Button size="lg" loading={busy === "publish"} disabled={place.missing.length > 0} onClick={() => void run("publish", () => publishPlace(module, place.id, publishKey.current))}>
            {`Publish ${words.place}`}
          </Button>
        </div>
      )}

      {!draft && (
        <section className={vendor.card}>
          <dl className={vendor.stats}>
            <div>
              <dt>Appointments to come</dt>
              <dd>{place.upcoming}</dd>
            </div>
            <div>
              <dt>{capital(words.staffs)}</dt>
              <dd>{place.staffList.length}</dd>
            </div>
            {place.rating?.average != null && place.rating.count > 0 && (
              <div>
                <dt>Rating</dt>
                <dd>{place.rating.average.toFixed(1)}</dd>
              </div>
            )}
          </dl>
          <span className={vendor.faint}>Your share of each appointment is paid out after it’s over.</span>
        </section>
      )}

      {(place.audience || place.registration || place.amenities.length > 0 || place.bufferMinutes > 0) && (
        <span className={vendor.muted}>
          {[
            place.audience ? `For ${AUDIENCE_LABEL[place.audience].toLowerCase()}` : null,
            place.registration ? `Registration ${place.registration}` : null,
            place.bufferMinutes ? `${minutesText(place.bufferMinutes)} gap after each appointment` : null,
            place.amenities.length ? `At the ${words.place}: ${place.amenities.map((a) => AMENITY_LABEL[a]).join(", ")}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      )}

      <div className={vendor.spread}>
        <h2 className={vendor.section}>{capital(words.staffs)}</h2>
        {!removed && (
          <ButtonLink href={`${here}/staff/new`} variant="secondary" icon={<Icon name="plus" size={16} />}>
            {`Add a ${words.staff}`}
          </ButtonLink>
        )}
      </div>
      {place.staffList.length ? (
        <ul className={vendor.rows}>
          {place.staffList.map((s) => (
            <li key={s.id}>
              <Link href={`${here}/staff/${s.id}`} className={vendor.row}>
                <Icon name="user" size={20} />
                <span className={vendor.rowText}>
                  <span className={vendor.rowTitle}>{s.name}</span>
                  {s.title && <span className={vendor.rowLine}>{s.title}</span>}
                  <span className={vendor.rowLine}>{hoursText(s.hours)}</span>
                  {(s.seats ?? 1) > 1 && <span className={vendor.rowLine}>{`${s.seats} ${words.customer}s at the same time`}</span>}
                </span>
                {s.status === "paused" && <Tag>Paused</Tag>}
                <Icon name="chevron-right" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={vendor.muted}>{`Each ${words.staff} has their own working hours, and ${words.customer}s book them for a time. Add at least one.`}</p>
      )}

      <div className={vendor.spread}>
        <h2 className={vendor.section}>{capital(words.services)}</h2>
        {!removed && (
          <ButtonLink href={`${here}/services/new`} variant="secondary" icon={<Icon name="plus" size={16} />}>
            {`Add a ${words.service}`}
          </ButtonLink>
        )}
      </div>
      {place.serviceList.length ? (
        <ul className={vendor.rows}>
          {place.serviceList.map((s) => {
            const who = s.staffIds.length ? place.staffList.filter((p) => s.staffIds.includes(p.id)).map((p) => p.name) : null;
            return (
              <li key={s.id}>
                <Link href={`${here}/services/${s.id}`} className={vendor.row}>
                  <Icon name={words.icon} size={20} />
                  <span className={vendor.rowText}>
                    <span className={vendor.rowTitle}>{s.name}</span>
                    <span className={vendor.rowLine}>{`${s.category.name} · ${minutesText(s.minutes)} · ${money(s.price)}`}</span>
                    <span className={vendor.rowLine}>{who ? `By ${who.join(", ")}` : `Every ${words.staff}`}</span>
                  </span>
                  {s.status === "paused" && <Tag>Paused</Tag>}
                  <Icon name="chevron-right" size={18} />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={vendor.muted}>{`A ${words.service} is what ${words.customer}s book, with how long it takes and its price. Add at least one.`}</p>
      )}

      <ul className={vendor.rows}>
        {!draft && <Row href={deskHref(module, place.id)} icon="grid" title="Today’s board" subtitle={`Every ${words.staff}’s day, block time, mark who turned up`} />}
        {!draft && <Row href={`${deskHref(module, place.id)}/bookings`} icon="calendar" title="Appointments" subtitle={`Upcoming and past, with each ${words.customer}’s details`} />}
        {!removed && <Row href={`${here}/edit`} icon="edit" title="Edit details" subtitle="Name, address, hours, amenities and refund hours" />}
        {!draft && <Row href={placeHref(module, place.id)} icon={words.icon} title={`See it as ${words.customer}s do`} subtitle={`The public page with ${words.services} and reviews`} />}
        <Row href={`/vendor/businesses/${place.business.id}/team`} icon="shield" title="Team" subtitle="Invite staff to your team and choose what they can do" />
      </ul>

      {deleting ? (
        <section className={vendor.card}>
          <h2 className={vendor.section}>Delete this draft?</h2>
          <p className={vendor.muted}>{`${place.name}, its ${words.staffs}, ${words.services} and photos will be deleted. This can’t be undone.`}</p>
          <div className={vendor.actions}>
            <Button variant="danger" loading={busy === "delete"} onClick={() => void remove()}>
              Delete
            </Button>
            <Button variant="ghost" disabled={busy === "delete"} onClick={() => setDeleting(false)}>
              Keep it
            </Button>
          </div>
        </section>
      ) : (
        draft && (
          <div className={vendor.actions}>
            <button type="button" className={vendor.link} data-muted onClick={() => setDeleting(true)}>
              Delete this draft
            </button>
          </div>
        )
      )}
    </div>
  );
}

/** A salon or clinic: photos, publishing, stylists or doctors with their hours, services with prices, and the way to the desk. */
export function ManagePlaceScreen({ module, id, fresh }: { module: ApptModule; id: string; fresh: boolean }) {
  const { data, error, reload, setData } = useLoad(() => vendorPlace(module, id), id);

  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [reload]);

  if (data) return <Dashboard module={module} place={data} setPlace={setData} reload={reload} fresh={fresh} />;
  if (error) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <Empty title={`${capital(WORDS[module].place)} not found`}>
          <ButtonLink href="/vendor/businesses" variant="secondary">
            Businesses
          </ButtonLink>
        </Empty>
      );
    }
    return <Failed error={error} onRetry={reload} />;
  }
  return <Loading rows={5} />;
}
