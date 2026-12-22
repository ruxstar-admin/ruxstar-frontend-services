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
import { addGymPhoto, deleteGym, publishGym, removeGymPhoto, vendorGym, type VendorGym } from "@/lib/api/gym";
import { deskHref, GYM_STATUS, gymHref, hoursText, MAX_PHOTOS, planPriceText, plural, vendorGymHref } from "@/lib/gym";
import { shrinkPhoto } from "@/lib/photo";
import vendor from "@/components/vendor/vendor.module.css";
import events from "@/components/events/events.module.css";

/** Gym photos show 16:9; the API keeps up to 10, the first being the cover. */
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

function Dashboard({ gym, setGym, reload, fresh }: { gym: VendorGym; setGym: (g: VendorGym) => void; reload: () => void; fresh: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const publishKey = useRef(newIdempotencyKey());
  const status = GYM_STATUS[gym.status];
  const draft = gym.status === "draft";
  const suspended = gym.status === "suspended";
  const list = `/vendor/businesses/${gym.business.id}/gyms`;
  const here = vendorGymHref(gym.id);

  const run = async (name: string, action: () => Promise<VendorGym>) => {
    setBusy(name);
    setFailure(null);
    try {
      setGym(await action());
    } catch (err) {
      setFailure(err instanceof ApiError ? formError(err).message : "That file is not a photo we can read.");
      if (name === "publish" && !keepIdempotencyKey(err)) publishKey.current = newIdempotencyKey();
      reload();
    } finally {
      setBusy(null);
    }
  };

  const addPhoto = (picked: File) => void run("photo", async () => addGymPhoto(gym.id, await shrinkPhoto(picked, PHOTO_SIDE, PHOTO_ASPECT)));

  const remove = async () => {
    setBusy("delete");
    try {
      await deleteGym(gym.id);
      router.replace(list);
    } catch (err) {
      setBusy(null);
      setDeleting(false);
      setFailure(formError(err).message);
    }
  };

  return (
    <div className={vendor.page}>
      <Back href={list}>Gyms</Back>

      {fresh && draft && (
        <p className={vendor.note}>
          <Icon name="check" size={20} />
          <span>Saved as a draft. Add photos and put a plan on sale, then publish.</span>
        </p>
      )}

      <div className={vendor.head}>
        <div className={vendor.identity}>
          <h1 className={vendor.title}>{gym.name}</h1>
          <span className={vendor.muted}>{`${gym.venue.address}, ${gym.venue.city}`}</span>
          {gym.hours.length > 0 && <span className={vendor.muted}>{hoursText(gym.hours)}</span>}
          {gym.womenOnly && <span className={vendor.muted}>Women only</span>}
        </div>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>

      {gym.suspension && (
        <p className={vendor.note} data-tone="danger">
          <Icon name="alert" size={20} />
          <span>{`Ruxstar suspended this gym: ${gym.suspension.reason} Memberships that hadn’t started were refunded in full. No one can join until it’s reinstated.`}</span>
        </p>
      )}

      <ul className={vendor.photos} aria-label="Photos">
        {gym.photos.map((photo, i) => (
          <li key={photo.id} className={vendor.photo}>
            <img src={photo.url} width={photo.width} height={photo.height} alt={i === 0 ? "Cover photo" : `Photo ${i + 1}`} loading="lazy" decoding="async" />
            {i === 0 && <span className={vendor.coverTag}>Cover</span>}
            {!suspended && (
              <button
                type="button"
                className={vendor.photoRemove}
                aria-label={`Remove photo ${i + 1}`}
                disabled={!!busy}
                onClick={() => void run(photo.id, () => removeGymPhoto(gym.id, photo.id))}
              >
                <Icon name="close" size={16} />
              </button>
            )}
          </li>
        ))}
        {!suspended && gym.photos.length < MAX_PHOTOS && (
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
      <span className={vendor.faint}>{`Up to ${MAX_PHOTOS} photos: the floor, the equipment, the changing rooms. The first is the cover.`}</span>

      {draft && gym.missing.length > 0 && (
        <div className={vendor.note}>
          <Icon name="info" size={20} />
          <div>
            <strong>Before you can publish</strong>
            <ul className={events.qList}>
              {gym.missing.map((m) => (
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
          <Button size="lg" loading={busy === "publish"} disabled={gym.missing.length > 0} onClick={() => void run("publish", () => publishGym(gym.id, publishKey.current))}>
            Publish gym
          </Button>
        </div>
      )}

      {!draft && (
        <section className={vendor.card}>
          <dl className={vendor.stats}>
            <div>
              <dt>Active members</dt>
              <dd>{gym.members.active}</dd>
            </div>
            <div>
              <dt>Starting soon</dt>
              <dd>{gym.members.upcoming}</dd>
            </div>
            {gym.rating?.average != null && gym.rating.count > 0 && (
              <div>
                <dt>Rating</dt>
                <dd>{gym.rating.average.toFixed(1)}</dd>
              </div>
            )}
          </dl>
          <span className={vendor.faint}>Your share of each membership is paid out from the day it starts.</span>
        </section>
      )}

      {gym.facilities.length > 0 && <span className={vendor.muted}>{`At the gym: ${gym.facilities.map((f) => f.name).join(", ")}`}</span>}

      <div className={vendor.spread}>
        <h2 className={vendor.section}>Plans</h2>
        {!suspended && (
          <ButtonLink href={`${here}/edit`} variant="secondary" icon={<Icon name="edit" size={16} />}>
            Change plans
          </ButtonLink>
        )}
      </div>
      {gym.plans.length ? (
        <ul className={vendor.rows}>
          {gym.plans.map((p) => (
            <li key={p.kind} className={vendor.row}>
              <Icon name="ticket" size={20} />
              <span className={vendor.rowText}>
                <span className={vendor.rowTitle}>{p.label}</span>
                <span className={vendor.rowLine}>{planPriceText(p)}</span>
                {p.freezeDays > 0 && <span className={vendor.rowLine}>{`Can be frozen for ${plural(p.freezeDays, "day")}`}</span>}
              </span>
              {!p.enabled && <Tag>Not on sale</Tag>}
            </li>
          ))}
        </ul>
      ) : (
        <p className={vendor.muted}>Month plans, a day pass or a trial, each with its price. Put at least one on sale.</p>
      )}

      {gym.trainers.length > 0 && (
        <>
          <h2 className={vendor.section}>Trainers</h2>
          <span className={vendor.muted}>{gym.trainers.map((t) => (t.speciality ? `${t.name} (${t.speciality})` : t.name)).join(", ")}</span>
        </>
      )}

      <ul className={vendor.rows}>
        {!draft && <Row href={deskHref(gym.id)} icon="camera" title="Front desk" subtitle="Scan passes, today’s check-ins and numbers" />}
        {!draft && <Row href={`${deskHref(gym.id)}/members`} icon="users" title="Members" subtitle="Active, ending soon, starting soon and past" />}
        {!suspended && <Row href={`${here}/edit`} icon="edit" title="Edit details" subtitle="Name, address, facilities, hours, plans and trainers" />}
        {!draft && <Row href={gymHref(gym.id)} icon="dumbbell" title="See it as members do" subtitle="The public page with plans, trainers and reviews" />}
        <Row href={`/vendor/businesses/${gym.business.id}/team`} icon="shield" title="Team" subtitle="Invite staff to your team and choose what they can do" />
      </ul>

      {deleting ? (
        <section className={vendor.card}>
          <h2 className={vendor.section}>Delete this draft?</h2>
          <p className={vendor.muted}>{`${gym.name}, its plans, trainers and photos will be deleted. This can’t be undone.`}</p>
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

/** A gym: photos, publishing, plans and trainers, and the way to the desk. */
export function VendorGymScreen({ id, fresh }: { id: string; fresh: boolean }) {
  const { data, error, reload, setData } = useLoad(() => vendorGym(id), id);

  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [reload]);

  if (data) return <Dashboard gym={data} setGym={setData} reload={reload} fresh={fresh} />;
  if (error) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <Empty title="Gym not found">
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
