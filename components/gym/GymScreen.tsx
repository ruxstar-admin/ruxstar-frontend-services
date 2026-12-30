"use client";

import { useVisit } from "@/components/vendor/use-visit";
import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink, Icon, Tag, type IconName } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { ListingReviews } from "@/components/reviews/ListingReviews";
import { GroundPhoto } from "@/components/turf/GroundCard";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { getGym, type GymDetail } from "@/lib/api/gym";
import { ratingLine, type Review } from "@/lib/api/reviews";
import { money } from "@/lib/api/shops";
import type { Page } from "@/lib/api/social";
import { directionsUrl, hoursText, joinHref, planPriceText, plural, priceFromText } from "@/lib/gym";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";
import turf from "@/components/turf/turf.module.css";

function Fact({ icon, title, detail }: { icon: IconName; title: string; detail?: string | null }) {
  return (
    <div className={events.factRow}>
      <Icon name={icon} size={18} />
      <span className={events.factText}>
        <strong>{title}</strong>
        {detail && <span className={order.small}>{detail}</span>}
      </span>
    </div>
  );
}

/** Signed out, anyone can look; signing in comes before paying. */
function GymView({ gym, reviews }: { gym: GymDetail; reviews: Page<Review> | null }) {
  useVisit(gym.business.id);
  const photos = gym.photos.length ? gym.photos : gym.photo ? [gym.photo] : [];
  const live = gym.status === "live";
  const onSale = gym.plans.filter((p) => p.enabled);
  const joinable = live && gym.canJoin && onSale.length > 0;

  const action = (() => {
    if (!live) return null;
    if (!joinable) return <Button disabled>{gym.whyNot ?? "Not taking members"}</Button>;
    return <ButtonLink href={joinHref(gym.id)}>Join</ButtonLink>;
  })();

  return (
    <div className={order.page}>
      {photos.length > 1 ? (
        <ul className={turf.gallery} aria-label="Photos">
          {photos.map((p, i) => (
            <li key={p.id}>
              <img src={p.url} width={p.width} height={p.height} alt={`Photo ${i + 1} of ${gym.name}`} loading={i === 0 ? "eager" : "lazy"} decoding="async" />
            </li>
          ))}
        </ul>
      ) : (
        <GroundPhoto photo={photos[0] ?? null} name={gym.name} eager dimmed={!live} className={events.poster} />
      )}
      <div className={shop.head}>
        <div className={shop.tags}>
          <Tag tone="solid">Gym</Tag>
          {gym.womenOnly && <Tag>Women only</Tag>}
          {gym.trial && <Tag>{gym.trial.price ? "Trial" : "Free trial"}</Tag>}
        </div>
        <h1 className={events.eventTitle}>{gym.name}</h1>
        <p className={events.byLine}>{`By ${gym.business.name}`}</p>
      </div>

      {gym.status === "suspended" ? (
        <div className={order.news} role="status">
          <strong>Suspended</strong>
          <p className={order.small}>Ruxstar suspended this gym. It isn’t taking members.</p>
        </div>
      ) : gym.status === "draft" ? (
        <div className={order.news} role="status">
          <strong>Draft</strong>
          <p className={order.small}>{gym.whyNot ?? "This gym isn’t published yet. Only you can see it."}</p>
        </div>
      ) : null}

      <div className={shop.panel}>
        <Fact icon="map-pin" title={gym.venue.address} detail={[gym.venue.city, gym.venue.pincode].filter(Boolean).join(" ")} />
        <Fact icon="clock" title="Open" detail={hoursText(gym.hours)} />
        {gym.womenOnly && <Fact icon="users" title="For women only" detail="Only women can buy a membership here." />}
        {gym.rating && gym.rating.count > 0 && <Fact icon="star" title={ratingLine(gym.rating)} detail={`Across ${gym.business.name}’s gyms`} />}
        <a className={events.textLink} href={directionsUrl({ name: gym.name, address: gym.venue.address, city: gym.venue.city, point: gym.venue.point })} target="_blank" rel="noreferrer">
          Get directions
        </a>
      </div>

      {gym.facilities.length > 0 && (
        <section className={order.section}>
          <h2 className={order.overline}>Facilities</h2>
          <ul className={turf.amenities}>
            {gym.facilities.map((f) => (
              <li key={f.key}>
                <Icon name="check" size={14} />
                {f.name}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={order.section}>
        <h2 className={order.overline}>Plans and prices</h2>
        {onSale.length ? (
          <ul className={turf.courts}>
            {onSale.map((p) => (
              <li key={p.kind} className={turf.court}>
                <div className={turf.courtHead}>
                  <span className={turf.courtName}>{p.label}</span>
                  <strong>{p.price ? money(p.price) : "Free"}</strong>
                </div>
                <span className={order.small}>{planPriceText(p)}</span>
                {p.freezeDays > 0 && <span className={order.faint}>{`Freeze it for up to ${plural(p.freezeDays, "day")}`}</span>}
                {p.kind === "trial" && <span className={order.faint}>Once per member</span>}
                {joinable && (
                  <div>
                    <ButtonLink href={joinHref(gym.id, p.kind)} variant="secondary">
                      {p.kind === "trial" ? "Try it" : "Choose"}
                    </ButtonLink>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={order.small}>No plans on sale right now. Check back soon.</p>
        )}
        {gym.platformFee > 0 && onSale.some((p) => p.price > 0) && <p className={order.faint}>{`Plus a ${money(gym.platformFee)} platform fee on each paid plan.`}</p>}
      </section>

      {gym.trainers.length > 0 && (
        <section className={order.section}>
          <h2 className={order.overline}>Trainers</h2>
          <ul className={turf.addOns}>
            {gym.trainers.map((t) => (
              <li key={t.id}>
                <span className={turf.addOnText}>
                  <strong>{t.name}</strong>
                  {t.speciality && <span className={order.small}>{t.speciality}</span>}
                  {t.about && <span className={order.faint}>{t.about}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={order.section}>
        <h2 className={order.overline}>Paying and cancelling</h2>
        <p className={shop.text}>Plans are paid in full online when you join, from a start date you pick.</p>
        <p className={shop.text}>
          You can cancel before the start date and get back everything but the platform fee. Once it has started, it runs its course; plans with freeze days can
          be paused instead.
        </p>
        <p className={order.faint}>Each payment comes with a GST invoice you can download from the membership.</p>
      </section>

      {gym.description && (
        <section className={order.section}>
          <h2 className={order.overline}>About</h2>
          <p className={shop.text}>{gym.description}</p>
        </section>
      )}

      {reviews && <ListingReviews module="gym" id={gym.id} initial={reviews} />}

      {action && (
        <div className={shop.orderBar}>
          <span className={shop.orderText}>
            <strong>{priceFromText(gym)}</strong>
            <span className={order.faint}>{gym.city}</span>
          </span>
          {action}
        </div>
      )}
    </div>
  );
}

/**
 * One gym: photos, where it is and its hours, facilities, plans with prices, trainers, how paying and cancelling work, and
 * reviews. The page arrives from the server with the gym and its first reviews; when you're signed in it is fetched again
 * here, so its owner sees a draft and everyone sees whether they can join right now.
 */
export function GymScreen({ id, initial, reviews }: { id: string; initial: GymDetail | null; reviews: Page<Review> | null }) {
  const me = useMe();
  const [full, setFull] = useState<GymDetail | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(
    () =>
      getGym(id).then(
        (g) => {
          setFull(g);
          setError(null);
        },
        (err: unknown) => setError(err),
      ),
    [id],
  );

  useEffect(() => {
    if (me === undefined) return;
    if (me === null) {
      if (!initial) void load();
      return;
    }
    void load();
    const onShow = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [me, load, initial]);

  const gym = full ?? initial;
  if (gym) return <GymView gym={gym} reviews={reviews} />;
  if (error) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <Empty title={gone ? "Gym not found" : "Could not load this gym"}>
        <p>{gone ? "It may have been taken down or the link is wrong." : formError(error).message}</p>
        {gone ? (
          <ButtonLink href="/discover?category=gym" variant="secondary">
            Find gyms
          </ButtonLink>
        ) : (
          <Button variant="secondary" icon={<Icon name="refresh" size={16} />} onClick={() => void load()}>
            Try again
          </Button>
        )}
      </Empty>
    );
  }
  return (
    <div className={order.page} aria-busy>
      <div className={shop.skeletonCard} />
    </div>
  );
}
