"use client";

import Link from "next/link";
import { Icon, Tag } from "@/components/ui";
import { listTickets } from "@/lib/api/support";
import type { Business } from "@/lib/api/vendor";
import { contactSupport, STATUS } from "@/lib/support";
import { useLoad } from "./use-load";
import styles from "./vendor.module.css";

/** Get help about the business you're looking at, and follow the requests still open. Same as the app. */
export function HelpCard({ business }: { business?: Business }) {
  const tickets = useLoad(() => listTickets(undefined));
  const open = (tickets.data?.items ?? []).filter((t) => t.status === "open" || t.status === "waiting").slice(0, 3);
  return (
    <>
      <h2 className={styles.overline}>Help</h2>
      <ul className={styles.rows}>
        <li>
          <Link href={contactSupport("business", business && { type: "business", id: business.id, label: business.name })} className={styles.row}>
            <Icon name="chat" size={20} />
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>Message support</span>
              <span className={styles.rowLine}>{business ? `About ${business.name}` : "About any of your businesses"}</span>
            </span>
            <Icon name="chevron-right" size={18} />
          </Link>
        </li>
        {open.map((t) => (
          <li key={t.id}>
            <Link href={`/support/${t.id}`} className={styles.row}>
              <Icon name="chat" size={20} />
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>{t.subject}</span>
                <span className={styles.rowLine}>{t.number}</span>
              </span>
              <Tag tone={STATUS[t.status].tone}>{STATUS[t.status].label}</Tag>
              <Icon name="chevron-right" size={18} />
            </Link>
          </li>
        ))}
      </ul>
      {tickets.error && !tickets.data ? (
        <p className={styles.faint}>
          Could not load your requests.{" "}
          <button type="button" className={styles.link} onClick={tickets.reload}>
            Try again
          </button>
        </p>
      ) : null}
    </>
  );
}
