import Link from "next/link";
import { ButtonLink, Icon } from "@/components/ui";
import { StepBar } from "@/components/coaching/parts";
import type { Business } from "@/lib/api/vendor";
import { draftStep, SETUP_LABEL, setupHref, setupScore, SIGNUP_STEPS } from "@/lib/vendor-setup";
import styles from "./vendor.module.css";

/** How far a draft has got: its step, what is done, and one tap to what comes next. */
export function SetupCard({ business }: { business: Business }) {
  const score = setupScore(business);
  return (
    <section className={styles.card} aria-label="Setup progress">
      <StepBar steps={SIGNUP_STEPS} at={draftStep(business)} />
      {score && (
        <>
          <p className={styles.muted}>{score.next ? `${score.done} of ${score.total} done` : "Everything is there. Check it below, then publish it."}</p>
          <progress className={styles.progress} max={score.total} value={score.done} aria-label={`${score.done} of ${score.total} done`} />
          <ul className={styles.rows}>
            {business.setup.map((s) => (
              <li key={s.item}>
                <Link href={setupHref(business.id, s.item)} className={styles.row}>
                  <Icon name={s.done ? "check" : "plus"} size={18} className={s.done ? styles.done : undefined} />
                  <span className={styles.rowText}>
                    <span className={styles.rowTitle}>{SETUP_LABEL[s.item]}</span>
                    <span className={styles.rowLine}>{s.done ? "Done" : "To do"}</span>
                  </span>
                  <Icon name="chevron-right" size={18} />
                </Link>
              </li>
            ))}
          </ul>
          {score.next && (
            <div>
              <ButtonLink href={setupHref(business.id, score.next)}>{`Next: ${SETUP_LABEL[score.next]}`}</ButtonLink>
            </div>
          )}
        </>
      )}
    </section>
  );
}
