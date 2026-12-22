"use client";

import { useEffect, useRef, useState } from "react";
import { Needs, useCan } from "@/components/admin/AdminFrame";
import { Failed, Fact, ReasonForm, date, styles } from "@/components/admin/parts";
import { GroundPhoto } from "@/components/turf/GroundCard";
import { useOnSignedOut } from "@/components/social/session";
import { Button, ButtonLink, Card, Icon, Skeleton, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { money } from "@/lib/api/shops";
import { consoleVenue, takeDownVenue, type ConsoleVenueDetail } from "@/lib/api/halls";
import { AMENITY_LABEL, capacityText, FOOD_LABEL, KIND_LABEL, plateText, plural, SESSION_LABEL, venueHref, VENUE_STATUS } from "@/lib/halls";
import { ago } from "@/lib/time";
import eventStyles from "@/components/events/events.module.css";

/** Drafts and live venues can be taken down; taken-down ones can't again. */
function TakeDown({ detail, onDone }: { detail: ConsoleVenueDetail; onDone: (next: ConsoleVenueDetail, message: string) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("businesses.manage");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());
  const { venue, bookings } = detail;
  if (!canManage || venue.status === "removed") return null;

  const message = bookings.upcoming
    ? `Every booking still to come is cancelled and refunded in full, platform fee included (${plural(bookings.upcoming, "booking")}). It can’t take bookings again. The owner and every customer refunded see your reason. This can’t be undone.`
    : "It can’t take bookings again. Nobody has a booking to come. The owner sees your reason. This can’t be undone.";

  async function takeDown(reason: string) {
    setBusy(true);
    try {
      const done = await takeDownVenue(venue.id, reason, key.current);
      key.current = newIdempotencyKey();
      setOpen(false);
      onDone(
        { ...detail, venue: done.venue, bookings: { ...bookings, upcoming: 0 } },
        done.refunded
          ? `Venue taken down. ${done.refunded} ${done.refunded === 1 ? "booking is" : "bookings are"} being refunded, and everyone has been told why.`
          : "Venue taken down. The owner has been told why.",
      );
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  if (open) {
    return (
      <ReasonForm
        prompt={`Take down ${venue.name}? ${message}`}
        placeholder="For example: the photos don’t show a real venue."
        confirm={bookings.upcoming ? "Take down and refund" : "Take down"}
        busy={busy}
        onCancel={() => setOpen(false)}
        onSubmit={(reason) => void takeDown(reason)}
      />
    );
  }

  return (
    <div className={styles.actions}>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Take down
      </Button>
    </div>
  );
}

/** One function hall venue for the Ruxstar team: who runs it, its halls, packages and terms, its bookings, and taking it down. */
export function ConsoleVenueScreen({ id }: { id: string }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canAudit = useCan("audit.view");
  const [detail, setDetail] = useState<ConsoleVenueDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    consoleVenue(id).then(
      (next) => live && setDetail(next),
      (err) => live && !onSignedOut(err) && setError(err),
    );
    return () => {
      live = false;
    };
  }, [id, attempt, onSignedOut]);

  const venue = detail?.venue;
  const status = venue ? VENUE_STATUS[venue.status] : null;

  return (
    <Needs need="businesses.view">
      <div className={styles.page}>
        <div>
          <ButtonLink href="/admin/halls" variant="ghost" icon={<Icon name="arrow-left" size={18} />}>
            Function halls
          </ButtonLink>
        </div>

        {error ? (
          <Failed
            error={error}
            onRetry={() => {
              setError(null);
              setAttempt((n) => n + 1);
            }}
          />
        ) : !detail || !venue || !status ? (
          <Skeleton height={420} radius={16} />
        ) : (
          <Card as="section" padding="lg" className={styles.page}>
            <GroundPhoto photo={venue.photos[0] ?? null} name={venue.name} className={eventStyles.poster} />
            <div className={styles.head}>
              <div>
                <h1 className={styles.title}>{venue.name}</h1>
                <p className={styles.muted}>{venue.hallList.length ? plural(venue.hallList.length, "hall") : "No halls yet"}</p>
              </div>
              <div className={styles.tags}>
                <Tag tone={status.tone}>{status.label}</Tag>
              </div>
            </div>

            {venue.removal && <p className={styles.note} data-tone="danger">{`Taken down by Ruxstar ${ago(venue.removal.at)}: ${venue.removal.reason}`}</p>}

            <dl className={styles.facts}>
              <Fact label="Business" value={venue.business.name} />
              <Fact label="Where" value={[venue.venue.address, venue.venue.city, venue.venue.pincode].filter(Boolean).join(", ")} />
              <Fact label="Paying" value={venue.terms.text} />
              <Fact label="Refunds" value={venue.refundRule} />
              <Fact label="Bookings to come" value={String(detail.bookings.upcoming)} />
              <Fact label="Bookings in all" value={`${detail.bookings.total} · ${detail.bookings.cancelled} cancelled`} />
              <Fact label="Amenities" value={venue.amenities.map((a) => AMENITY_LABEL[a]).join(", ") || "None listed"} />
              <Fact label="Photos" value={String(venue.photos.length)} />
              {venue.status === "draft" && venue.missing.length > 0 && <Fact label="Missing to publish" value={venue.missing.join(", ")} warn />}
              <Fact label="Published" value={venue.publishedAt ? date(venue.publishedAt) : "Not yet"} />
              <Fact label="Venue id" value={venue.id} />
            </dl>

            {venue.hallList.length > 0 && (
              <section className={styles.group}>
                <h2 className={styles.subtitle}>{`Halls · ${venue.hallList.length}`}</h2>
                <ul className={styles.list}>
                  {venue.hallList.map((h) => (
                    <li key={h.id} className={styles.item}>
                      <div className={styles.row}>
                        <span className={styles.whoRow}>
                          <span className={styles.name}>{h.name}</span>
                          <span className={`${styles.muted} ${styles.line}`}>{capacityText(h)}</span>
                          <span className={`${styles.muted} ${styles.line}`}>
                            {h.sessions.map((s) => `${SESSION_LABEL[s.session]} ${money(s.price)}${s.weekendPrice !== null ? ` (weekends ${money(s.weekendPrice)})` : ""}`).join(" · ") || "No sessions"}
                          </span>
                        </span>
                        {h.status === "paused" && (
                          <span className={styles.tags}>
                            <Tag>Paused</Tag>
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {venue.packages.length + venue.addOns.length > 0 && (
              <section className={styles.group}>
                <h2 className={styles.subtitle}>{`Packages and add-ons · ${venue.packages.length + venue.addOns.length}`}</h2>
                <ul className={styles.list}>
                  {venue.packages.map((p) => (
                    <li key={p.id} className={styles.item}>
                      <div className={styles.row}>
                        <span className={styles.whoRow}>
                          <span className={styles.name}>{p.name}</span>
                          <span className={`${styles.muted} ${styles.line}`}>
                            {p.kind === "catering" ? [KIND_LABEL.catering, p.food ? FOOD_LABEL[p.food] : null, plateText(p)].filter(Boolean).join(" · ") : KIND_LABEL.hall_only}
                          </span>
                        </span>
                        {p.status === "paused" && (
                          <span className={styles.tags}>
                            <Tag>Paused</Tag>
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                  {venue.addOns.map((a) => (
                    <li key={a.id} className={styles.item}>
                      <div className={styles.row}>
                        <span className={styles.whoRow}>
                          <span className={styles.name}>{a.name}</span>
                          <span className={`${styles.muted} ${styles.line}`}>{`Add-on · ${money(a.price)}`}</span>
                        </span>
                        {a.status === "paused" && (
                          <span className={styles.tags}>
                            <Tag>Paused</Tag>
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {venue.description && <p className={styles.text}>{venue.description}</p>}

            <TakeDown
              detail={detail}
              onDone={(next, message) => {
                setDetail(next);
                toast(message, "success");
              }}
            />

            <div className={styles.actions}>
              <ButtonLink href={`/admin/businesses/${venue.business.id}`} variant="ghost" icon={<Icon name="store" size={18} />}>
                Open the business
              </ButtonLink>
              {venue.status === "live" && (
                <ButtonLink href={venueHref(venue.id)} variant="ghost" icon={<Icon name="hall" size={18} />}>
                  See it as customers do
                </ButtonLink>
              )}
              {canAudit && (
                <ButtonLink href={`/admin/audit?target=${venue.id}`} variant="ghost" icon={<Icon name="clock" size={18} />}>
                  History for this venue
                </ButtonLink>
              )}
            </div>
          </Card>
        )}
      </div>
    </Needs>
  );
}
