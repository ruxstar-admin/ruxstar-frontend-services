"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Empty } from "@/components/social/PostList";
import { ButtonLink, Icon, type IconName } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { getInstitution, type Institution } from "@/lib/api/institutions";
import { institutionHref, manageHref, type ManagePage } from "@/lib/institutions";
import vendor from "@/components/vendor/vendor.module.css";

/**
 * A page only the institution's verified representatives use: loads the institution, and says so to anyone else. `hub`
 * is the manage page itself, which goes back to the institution's page; every other one goes back to the hub unless it
 * names its own `back`.
 */
export function Managed({
  id,
  hub,
  back,
  children,
}: {
  id: string;
  hub?: boolean;
  back?: { page: ManagePage; label: string };
  children: (institution: Institution, reload: () => void) => ReactNode;
}) {
  const { data, error, reload } = useLoad(() => getInstitution(id), id);
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  if (data.me.representative !== "verified") {
    return (
      <div className={vendor.page}>
        <Back href={institutionHref(data)}>{data.name}</Back>
        <Empty title="For its representatives">
          <p>Only the institution&apos;s representatives verified by Ruxstar can manage it.</p>
        </Empty>
        <div>
          <ButtonLink href={institutionHref(data)} variant="secondary">
            Back to its page
          </ButtonLink>
        </div>
      </div>
    );
  }
  return (
    <div className={vendor.page}>
      {back ? <Back href={manageHref(data, back.page)}>{back.label}</Back> : <Back href={hub ? institutionHref(data) : manageHref(data)}>{hub ? data.name : `Manage ${data.name}`}</Back>}
      {children(data, reload)}
    </div>
  );
}

/** A line saying writes wait for Ruxstar, shown while the institution isn't verified. */
export function NotVerifiedNote({ institution }: { institution: Institution }) {
  if (institution.status === "verified") return null;
  return (
    <p className={vendor.note} data-tone="danger">
      <Icon name="alert" size={20} />
      <span>
        {institution.status === "suspended"
          ? "Ruxstar put the institution on hold, so it can't take students, add representatives or start clubs for now."
          : "The institution has to be verified by Ruxstar first."}
      </span>
    </p>
  );
}

export function Tile({ href, icon, title, line }: { href: string; icon: IconName; title: string; line: string }) {
  return (
    <li>
      <Link href={href} className={vendor.tile}>
        <span className={vendor.tileTop}>
          <span className={vendor.tileIcon}>
            <Icon name={icon} size={24} />
          </span>
        </span>
        <span className={vendor.tileTitle}>{title}</span>
        <span className={vendor.tileLine}>{line}</span>
      </Link>
    </li>
  );
}
