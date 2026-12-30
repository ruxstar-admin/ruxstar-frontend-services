import { arrivalText, CHOOSE_DELIVERY, CHOOSE_NOTE, type CourierChoice } from "@/lib/courier-choice";
import { money } from "@/lib/api/shops";
import styles from "./order.module.css";

/** The courier companies that can bring this order, with what each costs. Same as the app. */
export function CourierChoices({ couriers, value, onChange }: { couriers: CourierChoice[]; value: number | null; onChange: (id: number) => void }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.overline}>{CHOOSE_DELIVERY}</h2>
      <div className={styles.choices} role="radiogroup" aria-label={CHOOSE_DELIVERY}>
        {couriers.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={c.id === value} className={`${styles.choice} ${styles.courierChoice}`} onClick={() => onChange(c.id)}>
            <span className={styles.courierText}>
              <strong>{c.labels.join(" · ")}</strong>
              <span className={styles.small}>{c.name}</span>
              <span className={styles.small}>{arrivalText(c.due)}</span>
              <span className={styles.faint}>{c.why}</span>
            </span>
            <strong>{money(c.charge)}</strong>
          </button>
        ))}
      </div>
      <p className={styles.faint}>{CHOOSE_NOTE}</p>
    </section>
  );
}
