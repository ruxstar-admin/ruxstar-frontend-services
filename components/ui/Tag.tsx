import type { ComponentProps } from "react";
import styles from "./Tag.module.css";

export type TagTone = "neutral" | "solid" | "success" | "warning" | "danger";

export function Tag({ tone = "neutral", className, ...rest }: ComponentProps<"span"> & { tone?: TagTone }) {
  return <span className={[styles.tag, styles[tone], className].filter(Boolean).join(" ")} {...rest} />;
}

/** Beside a module's name when it's switched off for everyone else and open to this person as a tester or Ruxstar staff. */
export function BetaTag() {
  return (
    <Tag className={styles.beta} title="Switched off for everyone else. You can use it as a tester.">
      Beta
    </Tag>
  );
}
