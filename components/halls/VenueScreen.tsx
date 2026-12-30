"use client";

import { useVisit } from "@/components/vendor/use-visit";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink, Icon, Tag, type IconName } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { ListingReviews } from "@/components/reviews/ListingReviews";
import { GroundPhoto } from "@/components/turf/GroundCard";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { getVenue, type HallView, type VenueDetail } from "@/lib/api/halls";
import { ratingLine, type Review } from "@/lib/api/reviews";
import { money } from "@/lib/api/shops";
import type { Page } from "@/lib/api/social";
import {
  addMonths,
  AMENITY_LABEL,
  bookHref,
  capacityText,
  dayShort,
  directionsUrl,
  FOOD_LABEL,
  istToday,
  KIND_LABEL,
  monthOf,
  plateText,
  plural,
  priceFromText,
  rangeText,
  SESSION_LABEL,
  visitHref,
  ROYALTY_NOTE,
  termsLine,
} from "@/lib/halls";
import { ServiceRules } from "./Services";
import { MonthGrid, useHallCalendar } from "./MonthGrid";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";
import turf from "@/components/turf/turf.module.css";
import styles from "./halls.module.css";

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

function HallCard({ hall }: { hall: HallView }) {
  const paused = hall.status === "paused";
  return (
    <li className={turf.court} data-paused={paused || undefined}>
      <div className={turf.courtHead}>
        <span className={turf.courtName}>{hall.name}</span>
        {paused && <Tag>Not taking bookings</Tag>}
      </div>
      <span className={order.small}>{capacityText(hall)}</span>
      <dl className={order.prices}>
        {hall.sessions.map((s) => (
          <div key={s.session} className={order.priceRow}>
            <dt>{`${s.name} · ${rangeText(s.start, s.end)}`}</dt>
            <dd>{s.weekendPrice !== null ? `${money(s.price)} · weekends ${money(s.weekendPrice)}` : money(s.price)}</dd>
          </div>
        ))}
      </dl>
      {hall.description && <span className={order.faint}>{hall.description}</span>}
      {hall.photos.length > 0 && (
        <ul className={turf.gallery} aria-label={`Photos of ${hall.name}`}>
          {hall.photos.map((p, i) => (
            <li key={p.id}>
              <img src={p.url} width={p.width} height={p.height} alt={`Photo ${i + 1} of ${hall.name}`} loading="lazy" decoding="async" />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Each hall's free dates by month; picking a date shows its sessions with a link to book one. */
function Availability({ venue, halls, bookable }: { venue: VenueDetail; halls: HallView[]; bookable: boolean }) {
  const [hallId, setHallId] = useState(halls[0]!.id);
  const [first] = useState(() => monthOf(istToday()));
  const [month, setMonth] = useState(first);
  const [date, setDate] = useState<string | null>(null);
  const { calendar, error, reload } = useHallCalendar(hallId, month);
  const day = calendar?.days.find((d) => d.date === date) ?? null;

  return (
    <section className={order.section} aria-labelledby="dates-title">
      <h2 id="dates-title" className={order.overline}>
        Dates
      </h2>
      {halls.length > 1 && (
        <div className={shop.chips} role="radiogroup" aria-label="Hall">
          {halls.map((h) => (
            <button
              key={h.id}
              type="button"
              role="radio"
              className={shop.subChip}
              aria-checked={h.id === hallId}
              onClick={() => {
                setHallId(h.id);
                setDate(null);
              }}
            >
              {h.name}
            </button>
          ))}
        </div>
      )}
      <MonthGrid
        calendar={calendar}
        error={error}
        reload={reload}
        month={month}
        onMonth={(m) => {
          setMonth(m);
          setDate(null);
        }}
        first={first}
        last={addMonths(first, 12)}
        value={date}
        onPick={(d) => setDate(d === date ? null : d)}
      />
      {day && (
        <ul className={styles.sessions} aria-label={dayShort(day.date)}>
          {day.sessions.map((s) => (
            <li key={s.session} className={turf.court} data-paused={!s.free || undefined}>
              <div className={turf.courtHead}>
                <span className={turf.courtName}>{SESSION_LABEL[s.session]}</span>
                {s.free ? <strong>{money(s.price)}</strong> : <Tag>Taken</Tag>}
              </div>
              <span className={order.small}>{`${rangeText(s.start, s.end)}${s.weekend ? " · weekend price" : ""}`}</span>
              {s.free && bookable && (
                <div>
                  <ButtonLink href={bookHref(venue.id, { hall: hallId, date: day.date, session: s.session })} variant="secondary">
                    Book this
                  </ButtonLink>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Signed out, anyone can look at free dates; signing in comes before paying or asking for a visit. */
function VenueView({ venue, reviews }: { venue: VenueDetail; reviews: Page<Review> | null }) {
  useVisit(venue.business.id);
  const photos = venue.photos.length ? venue.photos : venue.photo ? [venue.photo] : [];
  const live = venue.status === "live";
  const liveHalls = venue.hallList.filter((h) => h.status === "live");
  const bookable = live && venue.canBook && liveHalls.length > 0;
  const packages = venue.packages.filter((p) => p.status === "live");
  const addOns = venue.addOns.filter((a) => a.status === "live");

  const action = (() => {
    if (!live) return null;
    if (!bookable) return <Button disabled>{venue.whyNot ?? "Not taking bookings"}</Button>;
    return <ButtonLink href={bookHref(venue.id)}>Book a date</ButtonLink>;
  })();

  return (
    <div className={order.page}>
      {photos.length > 1 ? (
        <ul className={turf.gallery} aria-label="Photos">
          {photos.map((p, i) => (
            <li key={p.id}>
              <img src={p.url} width={p.width} height={p.height} alt={`Photo ${i + 1} of ${venue.name}`} loading={i === 0 ? "eager" : "lazy"} decoding="async" />
            </li>
          ))}
        </ul>
      ) : (
        <GroundPhoto photo={photos[0] ?? null} name={venue.name} eager dimmed={!live} className={events.poster} />
      )}
      <div className={shop.head}>
        <div className={shop.tags}>
          <Tag tone="solid">{plural(venue.hallList.length, "hall")}</Tag>
          {venue.capacity > 0 && <Tag>{`Up to ${plural(venue.capacity, "guest")}`}</Tag>}
          {packages.some((p) => p.kind === "catering") && <Tag>Catering</Tag>}
        </div>
        <h1 className={events.eventTitle}>{venue.name}</h1>
        <p className={events.byLine}>{`By ${venue.business.name}`}</p>
      </div>

      {venue.status === "removed" ? (
        <div className={order.news} role="status">
          <strong>Taken down</strong>
          <p className={order.small}>Ruxstar took this venue down. It isn’t taking bookings.</p>
        </div>
      ) : venue.status === "draft" ? (
        <div className={order.news} role="status">
          <strong>Draft</strong>
          <p className={order.small}>{venue.whyNot ?? "This venue isn’t published yet. Only you can see it."}</p>
        </div>
      ) : null}

      <div className={shop.panel}>
        <Fact icon="map-pin" title={venue.venue.address} detail={[venue.venue.city, venue.venue.pincode].filter(Boolean).join(" ")} />
        <Fact icon="wallet" title="Paying" detail={termsLine(venue.terms)} />
        <Fact icon="shield" title="Cancelling" detail={venue.refundRule} />
        {venue.rating && venue.rating.count > 0 && <Fact icon="star" title={ratingLine(venue.rating)} detail={`Across ${venue.business.name}’s venues`} />}
        <a className={events.textLink} href={directionsUrl({ name: venue.name, address: venue.venue.address, city: venue.venue.city, point: venue.venue.point })} target="_blank" rel="noreferrer">
          Get directions
        </a>
        {live && (
          <Link className={events.textLink} href={visitHref(venue.id)}>
            Ask to see the venue
          </Link>
        )}
      </div>

      {venue.amenities.length > 0 && (
        <section className={order.section}>
          <h2 className={order.overline}>At the venue</h2>
          <ul className={turf.amenities}>
            {venue.amenities.map((a) => (
              <li key={a}>
                <Icon name="check" size={14} />
                {AMENITY_LABEL[a]}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={order.section}>
        <h2 className={order.overline}>Halls and session prices</h2>
        {venue.hallList.length ? (
          <ul className={turf.courts}>
            {venue.hallList.map((h) => (
              <HallCard key={h.id} hall={h} />
            ))}
          </ul>
        ) : (
          <p className={order.small}>No halls yet. Check back soon.</p>
        )}
        {venue.platformFee > 0 && <p className={order.faint}>{`Plus a ${money(venue.platformFee)} platform fee on each booking.`}</p>}
      </section>

      {live && liveHalls.length > 0 && <Availability venue={venue} halls={liveHalls} bookable={bookable} />}

      {packages.length > 0 && (
        <section className={order.section}>
          <h2 className={order.overline}>Packages</h2>
          <ul className={turf.courts}>
            {packages.map((p) => (
              <li key={p.id} className={turf.court}>
                <div className={turf.courtHead}>
                  <span className={turf.courtName}>{p.name}</span>
                  <Tag>{p.food ? `${KIND_LABEL[p.kind]} · ${FOOD_LABEL[p.food]}` : KIND_LABEL[p.kind]}</Tag>
                </div>
                {p.kind === "catering" ? <span className={order.small}>{plateText(p)}</span> : <span className={order.small}>The hall alone, no food</span>}
                {p.menu && <span className={order.faint}>{p.menu}</span>}
                <ServiceRules services={p.services} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {packages.some((p) => p.services.some((s) => s.status === "live" && s.outside === "royalty")) && <p className={order.faint}>{ROYALTY_NOTE}</p>}

      {addOns.length > 0 && (
        <section className={order.section}>
          <h2 className={order.overline}>Add-ons</h2>
          <ul className={turf.addOns}>
            {addOns.map((a) => (
              <li key={a.id}>
                <span className={turf.addOnText}>
                  <strong>{a.name}</strong>
                  {a.description && <span className={order.small}>{a.description}</span>}
                </span>
                <strong>{money(a.price)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={order.section}>
        <h2 className={order.overline}>Payment and refunds</h2>
        <p className={shop.text}>{venue.terms.text}</p>
        <p className={shop.text}>{venue.refundRule}</p>
        <p className={order.faint}>Each payment comes with a GST invoice you can download from the booking.</p>
      </section>

      {venue.description && (
        <section className={order.section}>
          <h2 className={order.overline}>About</h2>
          <p className={shop.text}>{venue.description}</p>
        </section>
      )}

      {reviews && <ListingReviews module="halls" id={venue.id} initial={reviews} />}

      {action && (
        <div className={shop.orderBar}>
          <span className={shop.orderText}>
            <strong>{priceFromText(venue.priceFrom)}</strong>
            <span className={order.faint}>{`${plural(venue.halls, "hall")} · ${venue.city}`}</span>
          </span>
          {action}
        </div>
      )}
    </div>
  );
}

/**
 * One venue: photos, where it is, amenities, its halls with session prices and free dates, packages, add-ons, how paying
 * and refunds work, and reviews. The page arrives from the server with the venue and its first reviews; when you're signed
 * in it is fetched again here, so its owner sees a draft and everyone sees whether it is taking bookings right now.
 */
export function VenueScreen({ id, initial, reviews }: { id: string; initial: VenueDetail | null; reviews: Page<Review> | null }) {
  const me = useMe();
  const [full, setFull] = useState<VenueDetail | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(
    () =>
      getVenue(id).then(
        (v) => {
          setFull(v);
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

  const venue = full ?? initial;
  if (venue) return <VenueView venue={venue} reviews={reviews} />;
  if (error) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <Empty title={gone ? "Venue not found" : "Could not load this venue"}>
        <p>{gone ? "It may have been taken down or the link is wrong." : formError(error).message}</p>
        {gone ? (
          <ButtonLink href="/discover?category=halls" variant="secondary">
            Find function halls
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
