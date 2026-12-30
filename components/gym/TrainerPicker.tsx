"use client";

import { useId, useRef, useState } from "react";
import { Button, Segmented } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { getGym, type GymDetail, type MemberTrainer, type TrainerPick } from "@/lib/api/gym";
import { clockText } from "@/lib/turf";
import { pickOf, TRAINING, trainerDraftFor, trainingTimes, WEEK, type TrainerDraft } from "@/lib/gym-trainer";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import vendor from "@/components/vendor/vendor.module.css";

/** Who trains the member, how often and at what time. */
export function TrainerFields({ gym, draft, onChange, none }: { gym: Pick<GymDetail, "trainers" | "hours">; draft: TrainerDraft; onChange: (next: TrainerDraft) => void; none?: boolean }) {
  const id = useId();
  const times = trainingTimes(gym.hours, draft.every, draft.weekdays);
  const set = (next: Partial<TrainerDraft>) => onChange({ ...draft, ...next });
  return (
    <>
      <div className={shop.chips} role="radiogroup" aria-label="Trainer">
        {none && (
          <button type="button" role="radio" className={shop.subChip} aria-checked={!draft.trainerId} onClick={() => set({ trainerId: "" })}>
            No trainer
          </button>
        )}
        {gym.trainers.map((t) => (
          <button key={t.id} type="button" role="radio" className={shop.subChip} aria-checked={draft.trainerId === t.id} onClick={() => set({ trainerId: t.id })}>
            {t.speciality ? `${t.name} · ${t.speciality}` : t.name}
          </button>
        ))}
      </div>
      {draft.trainerId && (
        <>
          <Segmented label="How often" options={TRAINING} value={draft.every} onChange={(every) => set({ every })} />
          {draft.every === "week" && (
            <div className={vendor.chips} role="group" aria-label="Weekdays">
              {WEEK.map((w) => {
                const on = draft.weekdays.includes(w.day);
                return (
                  <button key={w.day} type="button" className={vendor.chip} aria-pressed={on} onClick={() => set({ weekdays: on ? draft.weekdays.filter((d) => d !== w.day) : [...draft.weekdays, w.day] })}>
                    {w.label}
                  </button>
                );
              })}
            </div>
          )}
          <div className={vendor.pair} data-even>
            {draft.every === "month" && (
              <div className={vendor.field}>
                <label className={vendor.label} htmlFor={`${id}-date`}>
                  Date each month
                </label>
                <select id={`${id}-date`} className={vendor.select} value={draft.date} onChange={(e) => set({ date: Number(e.target.value) })}>
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className={vendor.field}>
              <label className={vendor.label} htmlFor={`${id}-time`}>
                Time
              </label>
              <select id={`${id}-time`} className={vendor.select} value={times.includes(draft.time) ? draft.time : ""} onChange={(e) => set({ time: e.target.value })}>
                <option value="">Pick a time</option>
                {times.map((t) => (
                  <option key={t} value={t}>
                    {clockText(t)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {!times.length && <p className={order.faint}>The gym has no time open on all of these days. Pick fewer days.</p>}
        </>
      )}
    </>
  );
}

/** The trainer on a membership, with changing it: for the member, and for the gym's desk. */
export function MemberTrainerSection<T>({
  gymId,
  trainer,
  canSet,
  desk,
  save,
  onChanged,
}: {
  gymId: string;
  trainer: MemberTrainer | null;
  canSet: boolean;
  desk?: boolean;
  save: (pick: TrainerPick | null, key: string) => Promise<T>;
  onChanged: (next: T) => void;
}) {
  const [draft, setDraft] = useState<TrainerDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const gym = useLoad(() => (draft ? getGym(gymId) : Promise.resolve(null)), draft ? gymId : "");
  const attempt = useRef<{ sig: string; key: string } | null>(null);
  if (!trainer && !canSet) return null;
  const pick = draft && gym.data ? pickOf(draft, gym.data.trainers, gym.data.hours) : null;

  const send = async (next: TrainerPick | null) => {
    setBusy(true);
    setFailure(null);
    const sig = JSON.stringify(next);
    if (attempt.current?.sig !== sig) attempt.current = { sig, key: newIdempotencyKey() };
    try {
      onChanged(await save(next, attempt.current.key));
      attempt.current = null;
      setDraft(null);
    } catch (err) {
      setFailure(formError(err).message);
      if (!keepIdempotencyKey(err)) attempt.current = null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={order.section}>
      <h2 className={order.overline}>Trainer</h2>
      {trainer ? (
        <p className={order.small}>
          <strong>{trainer.name}</strong>
          {` · ${trainer.when}${trainer.by === "gym" ? (desk ? " · set by the gym" : " · set by your gym") : desk ? " · picked by the member" : ""}`}
        </p>
      ) : (
        <p className={order.small}>{desk ? "No trainer yet." : "You haven’t picked a trainer."}</p>
      )}
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      {canSet &&
        (draft ? (
          <div className={order.news}>
            {gym.data ? (
              gym.data.trainers.length ? (
                <TrainerFields gym={gym.data} draft={draft} onChange={setDraft} />
              ) : (
                <p className={order.small}>This gym lists no trainers now.</p>
              )
            ) : gym.error ? (
              <p className={order.error}>{formError(gym.error).message}</p>
            ) : (
              <p className={order.small}>Loading trainers…</p>
            )}
            <div className={order.actions}>
              <Button loading={busy} disabled={!pick} onClick={() => void send(pick)}>
                Save trainer
              </Button>
              {trainer && (
                <Button variant="ghost" disabled={busy} onClick={() => void send(null)}>
                  Remove trainer
                </Button>
              )}
              <Button variant="ghost" disabled={busy} onClick={() => setDraft(null)}>
                Not now
              </Button>
            </div>
          </div>
        ) : (
          <div className={order.actions}>
            <Button variant="secondary" onClick={() => setDraft(trainerDraftFor(trainer))}>
              {trainer ? "Change trainer or time" : desk ? "Assign a trainer" : "Pick a trainer"}
            </Button>
          </div>
        ))}
    </section>
  );
}
