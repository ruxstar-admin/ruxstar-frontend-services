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
import { consolePlace, takeDownPlace, type ApptModule, type ConsolePlaceDetail } from "@/lib/api/appointments";
import { AMENITY_LABEL, AUDIENCE_LABEL, capital, categoriesText, hoursText, minutesText, PLACE_STATUS, WORDS } from "@/lib/appointments";
import { ago } from "@/lib/time";
import eventStyles from "@/components/events/events.module.css";

/** Drafts and live places can be taken down; taken-down ones can't again. */
function TakeDown({ module, detail, onDone }: { module: ApptModule; detail: ConsolePlaceDetail; onDone: (next: ConsolePlaceDetail, message: string) => void }) {
  const words = WORDS[module];
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("businesses.manage");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());
  const { place, bookings } = detail;
  if (!canManage || place.status === "removed") return null;

  const message = bookings.upcoming
    ? `Every appointment still to come is cancelled and refunded in full, platform fee included (${bookings.upcoming} ${bookings.upcoming === 1 ? "appointment" : "appointments"}). It can’t take bookings again. The owner and every ${words.customer} refunded see your reason. This can’t be undone.`
    : "It can’t take bookings again. Nobody has an appointment to come. The owner sees your reason. This can’t be undone.";

  async function takeDown(reason: string) {
    setBusy(true);
    try {
      const done = await takeDownPlace(module, place.id, reason, key.current);
      key.current = newIdempotencyKey();
      setOpen(false);
      onDone(
        { ...detail, place: done.place, bookings: { ...bookings, upcoming: 0 } },
        done.refunded
          ? `${capital(words.place)} taken down. ${done.refunded} ${done.refunded === 1 ? "appointment is" : "appointments are"} being refunded, and everyone has been told why.`
          : `${capital(words.place)} taken down. The owner has been told why.`,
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
        prompt={`Take down ${place.name}? ${message}`}
        placeholder={`For example: the photos don’t show a real ${words.place}.`}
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

/** One salon or clinic for the Ruxstar team: who runs it, its people and services, its appointments, and taking it down. */
export function ConsolePlaceScreen({ module, id }: { module: ApptModule; id: string }) {
  const words = WORDS[module];
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canAudit = useCan("audit.view");
  const [detail, setDetail] = useState<ConsolePlaceDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    consolePlace(module, id).then(
      (next) => live && setDetail(next),
      (err) => live && !onSignedOut(err) && setError(err),
    );
    return () => {
      live = false;
    };
  }, [module, id, attempt, onSignedOut]);

  const place = detail?.place;
  const status = place ? PLACE_STATUS[place.status] : null;

  return (
    <Needs need="businesses.view">
      <div className={styles.page}>
        <div>
          <ButtonLink href={`/admin${words.path}`} variant="ghost" icon={<Icon name="arrow-left" size={18} />}>
            {capital(words.places)}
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
        ) : !detail || !place || !status ? (
          <Skeleton height={420} radius={16} />
        ) : (
          <Card as="section" padding="lg" className={styles.page}>
            <GroundPhoto photo={place.photos[0] ?? null} name={place.name} className={eventStyles.poster} />
            <div className={styles.head}>
              <div>
                <h1 className={styles.title}>{place.name}</h1>
                <p className={styles.muted}>{categoriesText(place.categories) || `No ${words.services} yet`}</p>
              </div>
              <div className={styles.tags}>
                <Tag tone={status.tone}>{status.label}</Tag>
              </div>
            </div>

            {place.removal && <p className={styles.note} data-tone="danger">{`Taken down by Ruxstar ${ago(place.removal.at)}: ${place.removal.reason}`}</p>}

            <dl className={styles.facts}>
              <Fact label="Business" value={place.business.name} />
              <Fact label="Where" value={[place.venue.address, place.venue.city, place.venue.pincode].filter(Boolean).join(", ")} />
              {module === "salon" && <Fact label="For" value={place.audience ? AUDIENCE_LABEL[place.audience] : "Not set"} />}
              {module === "clinic" && <Fact label="Registration" value={place.registration ?? "Not given"} warn={!place.registration} />}
              <Fact label="Hours" value={hoursText(place.hours)} />
              <Fact label="Appointments to come" value={String(detail.bookings.upcoming)} />
              <Fact label="Appointments in all" value={`${detail.bookings.total} · ${detail.bookings.cancelled} cancelled`} />
              <Fact label="Refunds" value={place.refundRule} />
              <Fact label="Amenities" value={place.amenities.map((a) => AMENITY_LABEL[a]).join(", ") || "None listed"} />
              <Fact label="Photos" value={String(place.photos.length)} />
              {place.status === "draft" && place.missing.length > 0 && <Fact label="Missing to publish" value={place.missing.join(", ")} warn />}
              <Fact label="Published" value={place.publishedAt ? date(place.publishedAt) : "Not yet"} />
              <Fact label={`${capital(words.place)} id`} value={place.id} />
            </dl>

            {place.staffList.length > 0 && (
              <section className={styles.group}>
                <h2 className={styles.subtitle}>{`${capital(words.staffs)} · ${place.staffList.length}`}</h2>
                <ul className={styles.list}>
                  {place.staffList.map((s) => (
                    <li key={s.id} className={styles.item}>
                      <div className={styles.row}>
                        <span className={styles.whoRow}>
                          <span className={styles.name}>{s.name}</span>
                          {s.title && <span className={`${styles.muted} ${styles.line}`}>{s.title}</span>}
                          <span className={`${styles.muted} ${styles.line}`}>{hoursText(s.hours)}</span>
                        </span>
                        {s.status === "paused" && (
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

            {place.serviceList.length > 0 && (
              <section className={styles.group}>
                <h2 className={styles.subtitle}>{`${capital(words.services)} · ${place.serviceList.length}`}</h2>
                <ul className={styles.list}>
                  {place.serviceList.map((s) => (
                    <li key={s.id} className={styles.item}>
                      <div className={styles.row}>
                        <span className={styles.whoRow}>
                          <span className={styles.name}>{s.name}</span>
                          <span className={`${styles.muted} ${styles.line}`}>{`${s.category.name} · ${minutesText(s.minutes)} · ${money(s.price)}`}</span>
                        </span>
                        {s.status === "paused" && (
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

            {place.description && <p className={styles.text}>{place.description}</p>}

            <TakeDown
              module={module}
              detail={detail}
              onDone={(next, message) => {
                setDetail(next);
                toast(message, "success");
              }}
            />

            <div className={styles.actions}>
              <ButtonLink href={`/admin/businesses/${place.business.id}`} variant="ghost" icon={<Icon name="store" size={18} />}>
                Open the business
              </ButtonLink>
              {place.status === "live" && (
                <ButtonLink href={`${words.path}/${place.id}`} variant="ghost" icon={<Icon name={words.icon} size={18} />}>
                  {`See it as ${words.customer}s do`}
                </ButtonLink>
              )}
              {canAudit && (
                <ButtonLink href={`/admin/audit?target=${place.id}`} variant="ghost" icon={<Icon name="clock" size={18} />}>
                  {`History for this ${words.place}`}
                </ButtonLink>
              )}
            </div>
          </Card>
        )}
      </div>
    </Needs>
  );
}
