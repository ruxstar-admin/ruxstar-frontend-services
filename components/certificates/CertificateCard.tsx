import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui";
import type { MyCertificate } from "@/lib/api/colleges";
import styles from "./certificates.module.css";

type Card = Omit<MyCertificate, "shown">;

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** `issuedOn` is a calendar date, YYYY-MM-DD. */
export const issuedDate = (issuedOn: string) => day.format(new Date(`${issuedOn}T00:00:00Z`));

export const verifyHref = (credentialId: string) => `/certificates/verify/${encodeURIComponent(credentialId)}`;

/** One certificate: who issued it, for what and when, with its credential ID anyone can check. */
export function CertificateCard({ c, tag, children }: { c: Card; tag?: ReactNode; children?: ReactNode }) {
  return (
    <article className={styles.card}>
      <span className={styles.logo} aria-hidden>
        {c.issuer.logo ? <img src={c.issuer.logo.url} alt="" /> : <Icon name="school" size={20} />}
      </span>
      <div className={styles.body}>
        <h3 className={styles.title}>
          {c.title} {tag}
        </h3>
        <p className={styles.meta}>{`${c.issuer.name} · ${c.college.name}`}</p>
        <p className={styles.meta}>{`Issued ${issuedDate(c.issuedOn)}`}</p>
        {c.description && <p className={styles.description}>{c.description}</p>}
        {c.file && (
          <a className={styles.file} href={c.file.url} target="_blank" rel="noreferrer">
            <img src={c.file.url} alt={`Certificate: ${c.title}`} width={c.file.width} height={c.file.height} loading="lazy" />
          </a>
        )}
        <p className={styles.credential}>
          <span>
            Credential ID <code>{c.credentialId}</code>
          </span>
          <Link href={verifyHref(c.credentialId)}>Check it</Link>
        </p>
      </div>
      {children && <div className={styles.extra}>{children}</div>}
    </article>
  );
}
