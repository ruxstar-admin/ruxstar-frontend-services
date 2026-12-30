"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { BetaTag, Icon, type IconName } from "@/components/ui";
import { MODULE_LABEL, type BusinessModule } from "@/lib/api/shops";
import { MODULE_ICON } from "@/lib/api/vendor";
import { litIndex, nextStep, stepMs } from "@/lib/category-highlight";
import styles from "@/components/shop/shop.module.css";

/** Local shops and groceries share an icon elsewhere; side by side they need their own. */
const iconOf = (module: BusinessModule): IconName => (module === "shop" ? "store" : MODULE_ICON[module]);

const REDUCED = "(prefers-reduced-motion: reduce)";
const watchMotion = (changed: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};

/**
 * Every open kind of business in a grid that stays put. One icon at a time is softly lit; pointing at, touching or focusing
 * one lights that one and pauses the rest. Only a press opens a category. Same as the app.
 */
export function CategoryGrid({
  modules,
  beta,
  onPick,
}: {
  modules: readonly BusinessModule[];
  /** Open to this person only as a tester or Ruxstar staff. */
  beta: ReadonlySet<BusinessModule>;
  onPick: (module: BusinessModule) => void;
}) {
  const still = useSyncExternalStore(
    watchMotion,
    () => window.matchMedia(REDUCED).matches,
    () => true,
  );
  const [step, setStep] = useState(0);
  const [pointed, setPointed] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const held = pointed ?? focused;
  const count = modules.length;
  const paused = still || held !== null || count === 0;

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setStep((s) => nextStep(s, count)), stepMs(step));
    return () => clearTimeout(t);
  }, [paused, step, count]);

  if (count === 0) return null;
  const lit = litIndex(step, count, held, still);
  return (
    <ul className={styles.categories} aria-label="Types of business">
      {modules.map((module, i) => (
        <li key={module}>
          <button
            type="button"
            className={styles.category}
            data-lit={lit === i || undefined}
            onPointerEnter={() => setPointed(i)}
            onPointerLeave={() => setPointed(null)}
            onPointerCancel={() => setPointed(null)}
            onFocus={() => setFocused(i)}
            onBlur={() => setFocused(null)}
            onClick={() => onPick(module)}
          >
            <span className={styles.categoryIcon}>
              <Icon name={iconOf(module)} size={28} />
            </span>
            <span className={styles.categoryLabel}>{module === "shop" ? "Shopping" : MODULE_LABEL[module]}</span>
            {beta.has(module) && <BetaTag />}
          </button>
        </li>
      ))}
    </ul>
  );
}
