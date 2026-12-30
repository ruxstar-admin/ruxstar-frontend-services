"use client";

import Link from "next/link";
import { Icon } from "@/components/ui";
import { getSignupDraft } from "@/lib/api/signup";
import styles from "./vendor.module.css";
import { useLoad } from "./use-load";

/** The business you started adding and left. Nothing shows without one, or when it can't be read. */
export function ResumeSignup() {
  const { data } = useLoad(getSignupDraft);
  if (!data) return null;
  return (
    <ul className={styles.rows}>
      <li>
        <Link href="/vendor/businesses/new" className={styles.row}>
          <Icon name="edit" size={20} />
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>{data.values.name.trim() ? `Finish adding ${data.values.name.trim()}` : "Finish adding your business"}</span>
            <span className={styles.rowLine}>Your details are saved. Carry on where you stopped.</span>
          </span>
          <Icon name="chevron-right" size={18} />
        </Link>
      </li>
    </ul>
  );
}
