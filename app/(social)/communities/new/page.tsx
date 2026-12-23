import type { Metadata } from "next";
import Link from "next/link";
import { Tile } from "@/components/institutions/manage";
import { Icon } from "@/components/ui";
import social from "@/components/social/social.module.css";
import vendor from "@/components/vendor/vendor.module.css";

export const metadata: Metadata = { title: "New community · Ruxstar", robots: { index: false } };

/** One way in for both kinds: a community anyone starts, or a college's, which Ruxstar checks first. */
export default function NewCommunityPage() {
  return (
    <div className={social.column}>
      <Link href="/communities" className={social.back}>
        <Icon name="arrow-left" size={18} /> Communities
      </Link>
      <h1 className={social.title}>New community</h1>
      <ul className={vendor.tiles}>
        <Tile href="/communities/new/community" icon="users" title="Community" line="For any group or interest. It goes live now and you are its admin." />
        <Tile
          href="/communities/new/college"
          icon="school"
          title="College or institution"
          line="For a college, school or coaching institute you speak for. Ruxstar checks your proof first."
        />
      </ul>
    </div>
  );
}
