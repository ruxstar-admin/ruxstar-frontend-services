"use client";

import Link from "next/link";
import { useState } from "react";
import { QrCode } from "@/components/kyc/QrCode";
import { Avatar } from "@/components/profile/Avatar";
import { useMe } from "@/components/social/session";
import { Icon } from "@/components/ui";
import styles from "../profile.module.css";

/** The profile photo. Pressing it turns it over to a QR code of the public profile, and back. Yours also has Change photo. */
export function ProfilePhoto({ ownerId, username, name, url }: { ownerId: string; username: string; name: string; url?: string | null }) {
  const me = useMe();
  const [flipped, setFlipped] = useState(false);
  const label = flipped ? `QR code to ${name}'s profile. Show the photo` : `${name}'s photo. Show the profile's QR code`;

  return (
    <div className={styles.photo} data-flipped={flipped || undefined}>
      <div className={styles.photoStage}>
        <button type="button" className={styles.photoTurn} aria-label={label} title={flipped ? "Show the photo" : "Show QR code"} onClick={() => setFlipped((f) => !f)}>
          <span className={styles.photoFace} aria-hidden>
            <Avatar name={name} url={url} size="var(--avatar)" />
          </span>
          <span className={styles.photoFace} data-back aria-hidden>
            <QrCode value={`https://ruxstar.com/u/${username}`} label="" />
          </span>
        </button>
        {me?.id === ownerId && !flipped && (
          <Link href="/account#profile" className={styles.photoEdit} aria-label="Change photo" title="Change photo">
            <Icon name="camera" size={16} />
          </Link>
        )}
      </div>
    </div>
  );
}
