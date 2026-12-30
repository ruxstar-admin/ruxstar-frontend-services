import type { Diet } from "@/lib/api/store-types";
import styles from "./store.module.css";

export const DIET_LABEL: Record<Diet, string> = { veg: "Veg", egg: "Has egg", non_veg: "Non-veg" };
export const DIETS = Object.keys(DIET_LABEL) as Diet[];

/** The square and dot shown on food packs in India, with its word beside it when there's room. */
export function DietMark({ diet, word }: { diet: Diet; word?: boolean }) {
  return (
    <span className={styles.diet}>
      <span className={styles.dietMark} data-diet={diet} role={word ? undefined : "img"} aria-label={word ? undefined : DIET_LABEL[diet]} />
      {word && DIET_LABEL[diet]}
    </span>
  );
}

/** Any, Veg, Has egg, Non-veg: a product filter. */
export function DietChips({ value, onChange }: { value: Diet | ""; onChange: (next: Diet | "") => void }) {
  return (
    <ul className={styles.aisles} aria-label="Veg or non-veg">
      {(["", ...DIETS] as const).map((d) => (
        <li key={d || "any"}>
          <button type="button" className={styles.value} aria-pressed={value === d} onClick={() => onChange(d)}>
            {d ? <DietMark diet={d} word /> : "Any food"}
          </button>
        </li>
      ))}
    </ul>
  );
}
