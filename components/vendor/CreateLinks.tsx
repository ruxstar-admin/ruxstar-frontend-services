"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui";
import type { Business } from "@/lib/api/vendor";
import { createOptions } from "@/lib/vendor-create";
import styles from "./vendor.module.css";

/** Add a product, event, coupon or post. With more than one business it could be for, asks which. Same as the app. */
export function CreateLinks({ businesses }: { businesses: Business[] }) {
  const [asking, setAsking] = useState<string | null>(null);
  const options = createOptions(businesses);
  const open = options.find((o) => o.label === asking);
  if (!options.length) return null;
  return (
    <>
      <h2 className={styles.overline}>Add something</h2>
      <div className={styles.pickers}>
        {options.map((o) =>
          o.targets.length === 1 ? (
            <Link key={o.label} href={o.targets[0]!.href} className={styles.chip}>
              <Icon name={o.icon} size={16} />
              {o.label}
            </Link>
          ) : (
            <button key={o.label} type="button" className={styles.chip} aria-expanded={asking === o.label} onClick={() => setAsking(asking === o.label ? null : o.label)}>
              <Icon name={o.icon} size={16} />
              {o.label}
              <Icon name="chevron-down" size={14} />
            </button>
          ),
        )}
      </div>
      {open && (
        <ul className={styles.rows} aria-label={`${open.label}: choose a business`}>
          {open.targets.map((t) => (
            <li key={t.id}>
              <Link href={t.href} className={styles.row}>
                <Icon name={open.icon} size={20} />
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>{t.name}</span>
                  <span className={styles.rowLine}>{open.label}</span>
                </span>
                <Icon name="chevron-right" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
