"use client";

import { useEffect, useRef, useState } from "react";
import { Needs, useCan } from "@/components/admin/AdminFrame";
import { Failed, Fact, ReasonForm, date, styles } from "@/components/admin/parts";
import { GroundPhoto } from "@/components/turf/GroundCard";
import { useOnSignedOut } from "@/components/social/session";
import { Button, ButtonLink, Card, Icon, Skeleton, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { consoleGym, reinstateGym, suspendGym, type ConsoleGymDetail } from "@/lib/api/gym";
import { GYM_STATUS, gymHref, hoursText, planPriceText, plural } from "@/lib/gym";
import { ago } from "@/lib/time";
import eventStyles from "@/components/events/events.module.css";

/** Drafts and live gyms can be suspended; a suspended one can be reinstated. */
function Suspension({ detail, onDone }: { detail: ConsoleGymDetail; onDone: (next: ConsoleGymDetail, message: string) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("businesses.manage");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());
  const { gym, memberships } = detail;
  if (!canManage) return null;

  const fail = (err: unknown) => {
    if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
    if (!onSignedOut(err)) toast(formError(err).message, "danger");
  };

  async function suspend(reason: string) {
    setBusy(true);
    try {
      const done = await suspendGym(gym.id, reason, key.current);
      key.current = newIdempotencyKey();
      setOpen(false);
      onDone(
        { gym: done.gym, memberships: { ...memberships, upcoming: 0, cancelled: memberships.cancelled + done.refunded } },
        done.refunded
          ? `Gym suspended. ${plural(done.refunded, "membership")} not started yet ${done.refunded === 1 ? "is" : "are"} being refunded, and everyone has been told why.`
          : "Gym suspended. The owner has been told why.",
      );
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function reinstate() {
    setBusy(true);
    try {
      const done = await reinstateGym(gym.id, key.current);
      key.current = newIdempotencyKey();
      onDone({ ...detail, gym: done.gym }, done.gym.status === "live" ? "Gym reinstated. It’s back on the listings." : "Gym reinstated as a draft. The owner can publish it again.");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  if (gym.status === "suspended") {
    return (
      <div className={styles.actions}>
        <Button variant="secondary" loading={busy} onClick={() => void reinstate()}>
          Reinstate
        </Button>
      </div>
    );
  }

  if (open) {
    const message = memberships.upcoming
      ? `It leaves the listings and nobody can join. ${plural(memberships.upcoming, "membership")} not started yet ${memberships.upcoming === 1 ? "is" : "are"} cancelled and refunded in full, platform fee included. Running memberships carry on. The owner and every member refunded see your reason.`
      : "It leaves the listings and nobody can join. Running memberships carry on. The owner sees your reason.";
    return (
      <ReasonForm
        prompt={`Suspend ${gym.name}? ${message}`}
        placeholder="For example: the photos don’t show a real gym."
        confirm={memberships.upcoming ? "Suspend and refund" : "Suspend"}
        busy={busy}
        onCancel={() => setOpen(false)}
        onSubmit={(reason) => void suspend(reason)}
      />
    );
  }

  return (
    <div className={styles.actions}>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Suspend
      </Button>
    </div>
  );
}

/** One gym for the Ruxstar team: who runs it, its plans and trainers, its members, and suspending it. */
export function ConsoleGymScreen({ id }: { id: string }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canAudit = useCan("audit.view");
  const [detail, setDetail] = useState<ConsoleGymDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    consoleGym(id).then(
      (next) => live && setDetail(next),
      (err) => live && !onSignedOut(err) && setError(err),
    );
    return () => {
      live = false;
    };
  }, [id, attempt, onSignedOut]);

  const gym = detail?.gym;
  const status = gym ? GYM_STATUS[gym.status] : null;

  return (
    <Needs need="businesses.view">
      <div className={styles.page}>
        <div>
          <ButtonLink href="/admin/gyms" variant="ghost" icon={<Icon name="arrow-left" size={18} />}>
            Gyms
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
        ) : !detail || !gym || !status ? (
          <Skeleton height={420} radius={16} />
        ) : (
          <Card as="section" padding="lg" className={styles.page}>
            <GroundPhoto photo={gym.photos[0] ?? null} name={gym.name} className={eventStyles.poster} />
            <div className={styles.head}>
              <div>
                <h1 className={styles.title}>{gym.name}</h1>
                <p className={styles.muted}>{gym.womenOnly ? "Women only" : "Everyone"}</p>
              </div>
              <div className={styles.tags}>
                <Tag tone={status.tone}>{status.label}</Tag>
              </div>
            </div>

            {gym.suspension && <p className={styles.note} data-tone="danger">{`Suspended by Ruxstar ${ago(gym.suspension.at)}: ${gym.suspension.reason}`}</p>}

            <dl className={styles.facts}>
              <Fact label="Business" value={gym.business.name} />
              <Fact label="Where" value={[gym.venue.address, gym.venue.city, gym.venue.pincode].filter(Boolean).join(", ")} />
              <Fact label="Hours" value={gym.hours.length ? hoursText(gym.hours) : "None set"} />
              <Fact label="Active members" value={String(detail.memberships.active)} />
              <Fact label="Starting soon" value={String(detail.memberships.upcoming)} />
              <Fact label="Memberships in all" value={`${detail.memberships.total} · ${detail.memberships.cancelled} cancelled`} />
              <Fact label="Facilities" value={gym.facilities.map((f) => f.name).join(", ") || "None listed"} />
              <Fact label="Photos" value={String(gym.photos.length)} />
              {gym.status === "draft" && gym.missing.length > 0 && <Fact label="Missing to publish" value={gym.missing.join(", ")} warn />}
              <Fact label="Published" value={gym.publishedAt ? date(gym.publishedAt) : "Not yet"} />
              <Fact label="Gym id" value={gym.id} />
            </dl>

            {gym.plans.length > 0 && (
              <section className={styles.group}>
                <h2 className={styles.subtitle}>{`Plans · ${gym.plans.length}`}</h2>
                <ul className={styles.list}>
                  {gym.plans.map((p) => (
                    <li key={p.kind} className={styles.item}>
                      <div className={styles.row}>
                        <span className={styles.whoRow}>
                          <span className={styles.name}>{p.label}</span>
                          <span className={`${styles.muted} ${styles.line}`}>
                            {[planPriceText(p), p.freezeDays > 0 ? `${plural(p.freezeDays, "freeze day")}` : null].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        {!p.enabled && (
                          <span className={styles.tags}>
                            <Tag>Not on sale</Tag>
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {gym.trainers.length > 0 && (
              <section className={styles.group}>
                <h2 className={styles.subtitle}>{`Trainers · ${gym.trainers.length}`}</h2>
                <ul className={styles.list}>
                  {gym.trainers.map((t) => (
                    <li key={t.id} className={styles.item}>
                      <div className={styles.row}>
                        <span className={styles.whoRow}>
                          <span className={styles.name}>{t.name}</span>
                          {(t.speciality || t.about) && <span className={`${styles.muted} ${styles.line}`}>{[t.speciality, t.about].filter(Boolean).join(" · ")}</span>}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {gym.description && <p className={styles.text}>{gym.description}</p>}

            <Suspension
              detail={detail}
              onDone={(next, message) => {
                setDetail(next);
                toast(message, "success");
              }}
            />

            <div className={styles.actions}>
              <ButtonLink href={`/admin/businesses/${gym.business.id}`} variant="ghost" icon={<Icon name="store" size={18} />}>
                Open the business
              </ButtonLink>
              {gym.status === "live" && (
                <ButtonLink href={gymHref(gym.id)} variant="ghost" icon={<Icon name="dumbbell" size={18} />}>
                  See it as members do
                </ButtonLink>
              )}
              {canAudit && (
                <ButtonLink href={`/admin/audit?target=${gym.id}`} variant="ghost" icon={<Icon name="clock" size={18} />}>
                  History for this gym
                </ButtonLink>
              )}
            </div>
          </Card>
        )}
      </div>
    </Needs>
  );
}
