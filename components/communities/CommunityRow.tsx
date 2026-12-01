import Link from "next/link";
import { Tag } from "@/components/ui";
import { ROLE_LABEL, type Community } from "@/lib/api/communities";
import { compact } from "@/lib/time";
import social from "@/components/social/social.module.css";
import styles from "./communities.module.css";

export const membersLabel = (count: number) => `${compact(count)} ${count === 1 ? "member" : "members"}`;

/** A rounded tile with the community's first letter. */
export function CommunityMark({ name, large }: { name: string; large?: boolean }) {
  return (
    <span className={styles.mark} data-size={large ? "large" : undefined} aria-hidden>
      {name.trim().charAt(0).toUpperCase() || "#"}
    </span>
  );
}

export function CommunityRow({ community: c }: { community: Community }) {
  const about = c.about.split("\n")[0]?.trim();
  return (
    <li>
      <Link href={`/communities/${c.id}`} className={social.row}>
        <CommunityMark name={c.name} />
        <span className={social.rowText}>
          <span className={social.rowTitle}>{c.name}</span>
          <span className={social.rowSub}>{about ? `${membersLabel(c.memberCount)} · ${about}` : membersLabel(c.memberCount)}</span>
        </span>
        {c.myRole && c.myRole !== "member" && <Tag tone="solid">{ROLE_LABEL[c.myRole]}</Tag>}
      </Link>
    </li>
  );
}
