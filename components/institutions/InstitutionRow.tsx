import Link from "next/link";
import type { ReactNode } from "react";
import type { InstitutionCard, InstitutionPhoto } from "@/lib/api/institutions";
import { cardLine, institutionHref } from "@/lib/institutions";
import social from "@/components/social/social.module.css";
import styles from "./institutions.module.css";

/** The institution's logo, or a tile with its first letter. */
export function InstitutionMark({ name, logo, large }: { name: string; logo: InstitutionPhoto | null; large?: boolean }) {
  return (
    <span className={styles.mark} data-size={large ? "large" : undefined} aria-hidden>
      {logo ? <img src={logo.url} alt="" width={logo.width} height={logo.height} loading="lazy" decoding="async" /> : name.trim().charAt(0).toUpperCase() || "#"}
    </span>
  );
}

export function InstitutionRow({ institution: i, href, sub, tag }: { institution: InstitutionCard; href?: string; sub?: string; tag?: ReactNode }) {
  return (
    <li>
      <Link href={href ?? institutionHref(i.id)} className={social.row}>
        <InstitutionMark name={i.name} logo={i.logo} />
        <span className={social.rowText}>
          <span className={social.rowTitle}>{i.name}</span>
          <span className={social.rowSub}>{sub ?? cardLine(i)}</span>
        </span>
        {tag}
      </Link>
    </li>
  );
}
