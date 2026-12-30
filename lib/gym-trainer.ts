import type { Hours, MemberTrainer, TrainerPick, TrainerView, Training } from "./api/gym";

/** Picking a trainer: who, how often and when. */
export interface TrainerDraft {
  trainerId: string;
  every: Training;
  weekdays: number[];
  date: number;
  time: string;
}

export const TRAINING: { value: Training; label: string }[] = [
  { value: "day", label: "Daily" },
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
];
/** Monday first. */
export const WEEK: { day: number; label: string }[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => ({ day: (i + 1) % 7, label }));

const minutesOf = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

/** Every half hour the gym is open: on each picked weekday, or on any day for daily and monthly training. */
export function trainingTimes(hours: readonly Hours[], every: Training, weekdays: readonly number[]): string[] {
  const openAt = (day: number, m: number) => hours.some((h) => h.day === day && minutesOf(h.open) <= m && m < minutesOf(h.close));
  const days = every === "week" && weekdays.length ? weekdays : null;
  return Array.from({ length: 48 }, (_, i) => i * 30)
    .filter((m) => (days ? days.every((d) => openAt(d, m)) : hours.some((h) => openAt(h.day, m))))
    .map((m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
}

export const trainerDraftFor = (now: MemberTrainer | null | undefined, trainerId = ""): TrainerDraft => ({
  trainerId: now?.id ?? trainerId,
  every: now?.every ?? "week",
  weekdays: now?.every === "week" ? now.days : [],
  date: now?.every === "month" ? now.days[0]! : 1,
  time: now?.time ?? "",
});

/** Null while something is missing. */
export function pickOf(d: TrainerDraft, trainers: readonly TrainerView[], hours: readonly Hours[]): TrainerPick | null {
  if (!trainers.some((t) => t.id === d.trainerId)) return null;
  if (d.every === "week" && !d.weekdays.length) return null;
  if (!trainingTimes(hours, d.every, d.weekdays).includes(d.time)) return null;
  return { trainerId: d.trainerId, every: d.every, days: d.every === "week" ? d.weekdays : d.every === "month" ? [d.date] : [], time: d.time };
}
