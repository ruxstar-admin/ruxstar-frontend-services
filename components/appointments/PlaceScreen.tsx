"use client";

import { useVisit } from "@/components/vendor/use-visit";
import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink, Icon, Tag, type IconName } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { ListingReviews } from "@/components/reviews/ListingReviews";
import { TokenBox } from "@/components/appointments/TokenBox";
import { GroundPhoto } from "@/components/turf/GroundCard";
import { formError } from "@/lib/api/account";
import { getPlace, type ApptModule, type PlaceDetail, type ServiceView, type StaffView } from "@/lib/api/appointments";
import { ApiError } from "@/lib/api/client";
import { ratingLine, type Review } from "@/lib/api/reviews";
import { money } from "@/lib/api/shops";
import type { Page } from "@/lib/api/social";
import { AMENITY_LABEL, AUDIENCE_LABEL, capital, directionsUrl, hoursText, minutesText, placeHref, priceFromText, WORDS } from "@/lib/appointments";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";
import styles from "@/components/turf/turf.module.css";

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

function ServiceCard({ service, place, canBook }: { service: ServiceView; place: PlaceDetail; canBook: boolean }) {
  const paused = service.status === "paused";
  return (
    <li className={styles.court} data-paused={paused || undefined}>
      <div className={styles.courtHead}>
        <span className={styles.courtName}>{service.name}</span>
        {paused ? <Tag>Not taking bookings</Tag> : <strong>{money(service.price)}</strong>}
      </div>
      <span className={order.small}>{`${service.category.name} · ${minutesText(service.minutes)}`}</span>
      {service.description && <span className={order.faint}>{service.description}</span>}
      {canBook && !paused && (
        <div>
          <ButtonLink href={`${placeHref(place.module, place.id)}/book?services=${service.id}`} variant="secondary">
            Book this
          </ButtonLink>
        </div>
      )}
    </li>
  );
}

function StaffCard({ person }: { person: StaffView }) {
  return (
    <li className={styles.court} data-paused={person.status === "paused" || undefined}>
      <div className={styles.courtHead}>
        <span className={styles.courtName}>{person.name}</span>
        {person.status === "paused" && <Tag>Not taking bookings</Tag>}
      </div>
      {person.title && <span className={order.small}>{person.title}</span>}
      <span className={order.small}>{hoursText(person.hours)}</span>
      {person.about && <span className={order.faint}>{person.about}</span>}
    </li>
  );
}

/** Signed out, anyone can look at free times; signing in comes before paying. */
function PlaceView({ place, reviews }: { place: PlaceDetail; reviews: Page<Review> | null }) {
  useVisit(place.business.id);
  const words = WORDS[place.module];
  const photos = place.photos.length ? place.photos : place.photo ? [place.photo] : [];
  const live = place.status === "live";
  const bookable = live && place.canBook && place.serviceList.some((s) => s.status === "live");

  const action = (() => {
    if (!live) return null;
    if (!bookable) return <Button disabled>{place.whyNot ?? "Not taking bookings"}</Button>;
    return <ButtonLink href={`${placeHref(place.module, place.id)}/book`}>Book an appointment</ButtonLink>;
  })();

  return (
    <div className={order.page}>
      {photos.length > 1 ? (
        <ul className={styles.gallery} aria-label="Photos">
          {photos.map((p, i) => (
            <li key={p.id}>
              <img src={p.url} width={p.width} height={p.height} alt={`Photo ${i + 1} of ${place.name}`} loading={i === 0 ? "eager" : "lazy"} decoding="async" />
            </li>
          ))}
        </ul>
      ) : (
        <GroundPhoto photo={photos[0] ?? null} name={place.name} eager dimmed={!live} className={events.poster} />
      )}
      <div className={shop.head}>
        {(place.audience || place.categories.length > 0) && (
          <div className={shop.tags}>
            {place.audience && <Tag tone="solid">{AUDIENCE_LABEL[place.audience]}</Tag>}
            {place.categories.map((c) => (
              <Tag key={c.key}>{c.name}</Tag>
            ))}
          </div>
        )}
        <h1 className={events.eventTitle}>{place.name}</h1>
        <p className={events.byLine}>{`By ${place.business.name}`}</p>
      </div>

      {place.status === "removed" ? (
        <div className={order.news} role="status">
          <strong>Taken down</strong>
          <p className={order.small}>{`Ruxstar took this ${words.place} down. It isn’t taking bookings.`}</p>
        </div>
      ) : place.status === "draft" ? (
        <div className={order.news} role="status">
          <strong>Draft</strong>
          <p className={order.small}>{place.whyNot ?? `This ${words.place} isn’t published yet. Only you can see it.`}</p>
        </div>
      ) : null}

      <div className={shop.panel}>
        <Fact icon="map-pin" title={place.venue.address} detail={[place.venue.city, place.venue.pincode].filter(Boolean).join(" ")} />
        <Fact icon="clock" title="Open" detail={hoursText(place.hours)} />
        {place.registration && <Fact icon="verified" title="Registration" detail={place.registration} />}
        <Fact icon="shield" title="Cancelling" detail={place.refundRule} />
        <Fact icon="calendar" title="Changing the time" detail={place.changeRule ?? `This ${words.place} doesn’t allow time changes.`} />
        {place.rating && place.rating.count > 0 && <Fact icon="star" title={ratingLine(place.rating)} detail={`Across ${place.business.name}’s ${words.places}`} />}
        <a className={events.textLink} href={directionsUrl({ name: place.name, address: place.venue.address, city: place.venue.city, point: place.venue.point })} target="_blank" rel="noreferrer">
          Get directions
        </a>
      </div>

      {place.amenities.length > 0 && (
        <section className={order.section}>
          <h2 className={order.overline}>{`At the ${words.place}`}</h2>
          <ul className={styles.amenities}>
            {place.amenities.map((a) => (
              <li key={a}>
                <Icon name="check" size={14} />
                {AMENITY_LABEL[a]}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={order.section}>
        <h2 className={order.overline}>{`${capital(words.services)} and prices`}</h2>
        {place.serviceList.length ? (
          <ul className={styles.courts}>
            {place.serviceList.map((s) => (
              <ServiceCard key={s.id} service={s} place={place} canBook={bookable} />
            ))}
          </ul>
        ) : (
          <p className={order.small}>{`No ${words.services} yet. Check back soon.`}</p>
        )}
        {place.platformFee > 0 && <p className={order.faint}>{`Plus a ${money(place.platformFee)} platform fee on each appointment.`}</p>}
      </section>

      {place.staffList.length > 0 && (
        <section className={order.section}>
          <h2 className={order.overline}>{capital(words.staffs)}</h2>
          <ul className={styles.courts}>
            {place.staffList.map((p) => (
              <StaffCard key={p.id} person={p} />
            ))}
          </ul>
        </section>
      )}

      {live && <TokenBox module={place.module} placeId={place.id} own={place.whyNot === `This is your ${words.place}.`} />}

      {place.description && (
        <section className={order.section}>
          <h2 className={order.overline}>About</h2>
          <p className={shop.text}>{place.description}</p>
        </section>
      )}

      {reviews && <ListingReviews module={place.module} id={place.id} initial={reviews} />}

      {action && (
        <div className={shop.orderBar}>
          <span className={shop.orderText}>
            <strong>{priceFromText(place.priceFrom)}</strong>
            <span className={order.faint}>{`${place.staff} ${place.staff === 1 ? words.staff : words.staffs} · ${place.city}`}</span>
          </span>
          {action}
        </div>
      )}
    </div>
  );
}

/**
 * One salon or clinic: photos, where and when it's open, amenities, services with their prices, the stylists or doctors,
 * refunds and reviews. The page arrives from the server with the place and its first reviews; when you're signed in it is
 * fetched again here, so its owner sees a draft and everyone sees whether it is taking bookings right now. Same as the app.
 */
export function PlaceScreen({ module, id, initial, reviews }: { module: ApptModule; id: string; initial: PlaceDetail | null; reviews: Page<Review> | null }) {
  const me = useMe();
  const [full, setFull] = useState<PlaceDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const words = WORDS[module];

  const load = useCallback(
    () =>
      getPlace(module, id).then(
        (p) => {
          setFull(p);
          setError(null);
        },
        (err: unknown) => setError(err),
      ),
    [module, id],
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

  const place = full ?? initial;
  if (place) return <PlaceView place={place} reviews={reviews} />;
  if (error) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <Empty title={gone ? `${capital(words.place)} not found` : `Could not load this ${words.place}`}>
        <p>{gone ? "It may have been taken down or the link is wrong." : formError(error).message}</p>
        {gone ? (
          <ButtonLink href={`/discover?category=${module}`} variant="secondary">
            {`Find ${words.places}`}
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
