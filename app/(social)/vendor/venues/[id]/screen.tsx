"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Tag, type IconName } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { addVenuePhoto, deleteVenue, publishVenue, removeVenuePhoto, vendorVenue, type VendorVenue } from "@/lib/api/halls";
import { money } from "@/lib/api/shops";
import { AMENITY_LABEL, capacityText, deskHref, FOOD_LABEL, KIND_LABEL, MAX_PHOTOS, plateText, VENUE_STATUS, vendorVenueHref, venueHref } from "@/lib/halls";
import { shrinkPhoto } from "@/lib/photo";
import vendor from "@/components/vendor/vendor.module.css";
import events from "@/components/events/events.module.css";

/** Venue photos show 16:9; the API keeps them within 1440 px and up to 8, the first being the cover. */
const PHOTO_SIDE = 1440;
const PHOTO_ASPECT = 16 / 9;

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

function Dashboard({ venue, setVenue, reload, fresh }: { venue: VendorVenue; setVenue: (v: VendorVenue) => void; reload: () => void; fresh: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const publishKey = useRef(newIdempotencyKey());
  const status = VENUE_STATUS[venue.status];
  const draft = venue.status === "draft";
  const removed = venue.status === "removed";
  const list = `/vendor/businesses/${venue.business.id}/venues`;
  const here = vendorVenueHref(venue.id);

  const run = async (name: string, action: () => Promise<VendorVenue>) => {
    setBusy(name);
    setFailure(null);
    try {
      setVenue(await action());
    } catch (err) {
      setFailure(err instanceof ApiError ? formError(err).message : "That file is not a photo we can read.");
      if (name === "publish" && !keepIdempotencyKey(err)) publishKey.current = newIdempotencyKey();
      reload();
    } finally {
      setBusy(null);
    }
  };

  const addPhoto = (picked: File) => void run("photo", async () => addVenuePhoto(venue.id, await shrinkPhoto(picked, PHOTO_SIDE, PHOTO_ASPECT)));

  const remove = async () => {
    setBusy("delete");
    try {
      await deleteVenue(venue.id);
      router.replace(list);
    } catch (err) {
      setBusy(null);
      setDeleting(false);
      setFailure(formError(err).message);
    }
  };

  return (
    <div className={vendor.page}>
      <Back href={list}>Venues</Back>

      {fresh && draft && (
        <p className={vendor.note}>
          <Icon name="check" size={20} />
          <span>Saved as a draft. Add photos and a hall with session prices, then publish.</span>
        </p>
      )}

      <div className={vendor.head}>
        <div className={vendor.identity}>
          <h1 className={vendor.title}>{venue.name}</h1>
          <span className={vendor.muted}>{`${venue.venue.address}, ${venue.venue.city}`}</span>
          <span className={vendor.muted}>{venue.terms.text}</span>
          <span className={vendor.muted}>{venue.refundRule}</span>
        </div>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>

      {venue.removal && (
        <p className={vendor.note} data-tone="danger">
          <Icon name="alert" size={20} />
          <span>{`Ruxstar took this venue down: ${venue.removal.reason} Every booking still to come was refunded in full.`}</span>
        </p>
      )}

      <ul className={vendor.photos} aria-label="Photos">
        {venue.photos.map((photo, i) => (
          <li key={photo.id} className={vendor.photo}>
            <img src={photo.url} width={photo.width} height={photo.height} alt={i === 0 ? "Cover photo" : `Photo ${i + 1}`} loading="lazy" decoding="async" />
            {i === 0 && <span className={vendor.coverTag}>Cover</span>}
            {!removed && (
              <button
                type="button"
                className={vendor.photoRemove}
                aria-label={`Remove photo ${i + 1}`}
                disabled={!!busy}
                onClick={() => void run(photo.id, () => removeVenuePhoto(venue.id, photo.id))}
              >
                <Icon name="close" size={16} />
              </button>
            )}
          </li>
        ))}
        {!removed && venue.photos.length < MAX_PHOTOS && (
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
      <span className={vendor.faint}>{`Up to ${MAX_PHOTOS} photos of the venue. The first is the cover. Each hall can have its own photos too.`}</span>

      {draft && venue.missing.length > 0 && (
        <div className={vendor.note}>
          <Icon name="info" size={20} />
          <div>
            <strong>Before you can publish</strong>
            <ul className={events.qList}>
              {venue.missing.map((m) => (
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
          <Button size="lg" loading={busy === "publish"} disabled={venue.missing.length > 0} onClick={() => void run("publish", () => publishVenue(venue.id, publishKey.current))}>
            Publish venue
          </Button>
        </div>
      )}

      {!draft && (
        <section className={vendor.card}>
          <dl className={vendor.stats}>
            <div>
              <dt>Bookings to come</dt>
              <dd>{venue.upcoming}</dd>
            </div>
            <div>
              <dt>Halls</dt>
              <dd>{venue.hallList.length}</dd>
            </div>
            {venue.rating?.average != null && venue.rating.count > 0 && (
              <div>
                <dt>Rating</dt>
                <dd>{venue.rating.average.toFixed(1)}</dd>
              </div>
            )}
          </dl>
          <span className={vendor.faint}>Your share of the advance and the balance is paid out after the event.</span>
        </section>
      )}

      {venue.amenities.length > 0 && <span className={vendor.muted}>{`At the venue: ${venue.amenities.map((a) => AMENITY_LABEL[a]).join(", ")}`}</span>}

      <div className={vendor.spread}>
        <h2 className={vendor.section}>Halls</h2>
        {!removed && (
          <ButtonLink href={`${here}/halls/new`} variant="secondary" icon={<Icon name="plus" size={16} />}>
            Add a hall
          </ButtonLink>
        )}
      </div>
      {venue.hallList.length ? (
        <ul className={vendor.rows}>
          {venue.hallList.map((h) => (
            <li key={h.id}>
              <Link href={`${here}/halls/${h.id}`} className={vendor.row}>
                <Icon name="hall" size={20} />
                <span className={vendor.rowText}>
                  <span className={vendor.rowTitle}>{h.name}</span>
                  <span className={vendor.rowLine}>{capacityText(h)}</span>
                  <span className={vendor.rowLine}>{h.sessions.length ? h.sessions.map((s) => `${s.name} ${money(s.price)}`).join(" · ") : "No sessions priced yet"}</span>
                </span>
                {h.status === "paused" && <Tag>Paused</Tag>}
                <Icon name="chevron-right" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={vendor.muted}>Each hall has its capacity and its sessions (morning, evening, full day) with prices. Add at least one.</p>
      )}

      <div className={vendor.spread}>
        <h2 className={vendor.section}>Packages</h2>
        {!removed && (
          <ButtonLink href={`${here}/packages/new`} variant="secondary" icon={<Icon name="plus" size={16} />}>
            Add a package
          </ButtonLink>
        )}
      </div>
      {venue.packages.length ? (
        <ul className={vendor.rows}>
          {venue.packages.map((p) => (
            <li key={p.id}>
              <Link href={`${here}/packages/${p.id}`} className={vendor.row}>
                <Icon name={p.kind === "catering" ? "receipt" : "hall"} size={20} />
                <span className={vendor.rowText}>
                  <span className={vendor.rowTitle}>{p.name}</span>
                  <span className={vendor.rowLine}>{[KIND_LABEL[p.kind], p.food ? FOOD_LABEL[p.food] : null, plateText(p) || null, p.services.length ? `${p.services.length} service${p.services.length === 1 ? "" : "s"}` : null].filter(Boolean).join(" · ")}</span>
                </span>
                {p.status === "paused" && <Tag>Paused</Tag>}
                <Icon name="chevron-right" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={vendor.muted}>Optional. Catering packages are priced by the plate; customers can always book just the hall.</p>
      )}

      <div className={vendor.spread}>
        <h2 className={vendor.section}>Add-ons</h2>
        {!removed && (
          <ButtonLink href={`${here}/add-ons/new`} variant="secondary" icon={<Icon name="plus" size={16} />}>
            Add an add-on
          </ButtonLink>
        )}
      </div>
      {venue.addOns.length ? (
        <ul className={vendor.rows}>
          {venue.addOns.map((a) => (
            <li key={a.id}>
              <Link href={`${here}/add-ons/${a.id}`} className={vendor.row}>
                <Icon name="star" size={20} />
                <span className={vendor.rowText}>
                  <span className={vendor.rowTitle}>{a.name}</span>
                  <span className={vendor.rowLine}>{money(a.price)}</span>
                </span>
                {a.status === "paused" && <Tag>Paused</Tag>}
                <Icon name="chevron-right" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={vendor.muted}>Optional. Decoration, a DJ, a photographer: a fixed price per booking.</p>
      )}

      <ul className={vendor.rows}>
        {!draft && <Row href={deskHref(venue.id)} icon="calendar" title="Calendar" subtitle="Each month’s bookings, block dates, site visits" />}
        {!draft && <Row href={`${deskHref(venue.id)}/bookings`} icon="receipt" title="Bookings" subtitle="Upcoming and past, with payments and customers" />}
        {!removed && <Row href={`${here}/edit`} icon="edit" title="Edit details" subtitle="Name, address, amenities, advance, balance, charges, deposit and refund days" />}
        {!draft && <Row href={venueHref(venue.id)} icon="hall" title="See it as customers do" subtitle="The public page with halls, dates and reviews" />}
        <Row href={`/vendor/businesses/${venue.business.id}/team`} icon="shield" title="Team" subtitle="Invite staff to your team and choose what they can do" />
      </ul>

      {deleting ? (
        <section className={vendor.card}>
          <h2 className={vendor.section}>Delete this draft?</h2>
          <p className={vendor.muted}>{`${venue.name}, its halls, packages, add-ons and photos will be deleted. This can’t be undone.`}</p>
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

/** A venue: photos, publishing, halls with sessions and prices, packages, add-ons, and the way to the desk. */
export function VendorVenueScreen({ id, fresh }: { id: string; fresh: boolean }) {
  const { data, error, reload, setData } = useLoad(() => vendorVenue(id), id);

  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [reload]);

  if (data) return <Dashboard venue={data} setVenue={setData} reload={reload} fresh={fresh} />;
  if (error) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <Empty title="Venue not found">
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
