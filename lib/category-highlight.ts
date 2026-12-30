/** One icon is lit for LIT_MS, then its light fades for FADE_MS before the next one. */
export const LIT_MS = 1600;
export const FADE_MS = 500;

/** Even steps light an icon; the odd step after each is the pause while it fades. */
export const stepMs = (step: number) => (step % 2 === 0 ? LIT_MS : FADE_MS);
export const nextStep = (step: number, count: number) => (count > 0 ? (step + 1) % (count * 2) : 0);

/** Which icon is lit: the one being pointed at or focused, else the sequence's, else none while one fades. */
export function litIndex(step: number, count: number, held: number | null, still: boolean): number | null {
  if (held !== null) return held;
  if (still || step % 2 === 1 || step / 2 >= count) return null;
  return step / 2;
}
