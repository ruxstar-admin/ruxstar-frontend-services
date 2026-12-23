import Link from "next/link";
import { InstitutionMark } from "@/components/institutions/InstitutionRow";
import { Tag } from "@/components/ui";
import { ROLE_LABEL, type Community } from "@/lib/api/communities";
import { cardLine } from "@/lib/institutions";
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

/** A college's logo, or the first letter for every other kind. */
export function CommunityLogo({ community: c, large }: { community: Pick<Community, "name" | "college">; large?: boolean }) {
  return c.college ? <InstitutionMark name={c.name} logo={c.college.logo} large={large} /> : <CommunityMark name={c.name} large={large} />;
}

/** "College · Hyderabad", "Club at IIT Hyderabad", or null for a general community. */
export function kindLine(c: Pick<Community, "kind" | "college" | "parent">): string | null {
  if (c.college) return cardLine(c.college);
  if (c.kind === "club") return c.parent ? `Club at ${c.parent.name}` : "Club";
  return null;
}

export function CommunityRow({ community: c }: { community: Community }) {
  const about = c.about.split("\n")[0]?.trim();
  const sub = [kindLine(c), membersLabel(c.memberCount), c.kind === "general" ? about : null].filter(Boolean).join(" · ");
  return (
    <li>
      <Link href={`/communities/${c.id}`} className={social.row}>
        <CommunityLogo community={c} />
        <span className={social.rowText}>
          <span className={social.rowTitle}>{c.name}</span>
          <span className={social.rowSub}>{sub}</span>
        </span>
        {c.college?.status === "suspended" ? (
          <Tag tone="danger">On hold</Tag>
        ) : (
          c.myRole && c.myRole !== "member" && <Tag tone="solid">{ROLE_LABEL[c.myRole]}</Tag>
        )}
      </Link>
    </li>
  );
}
