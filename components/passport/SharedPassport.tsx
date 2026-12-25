"use client";

import { useEffect, useState } from "react";
import { CertificateCard } from "@/components/certificates/CertificateCard";
import { publicPassport, type PublicPassport } from "@/lib/api/passport";
import { publicRows, SECTION, type PassportRow } from "@/lib/passport";
import { EntryDetails, PassportDialog, PassportViews, SourceTag } from "./views";
import styles from "./passport.module.css";

/** What someone else shares from their Passport, or null: nothing shared, still loading, or it couldn't load. */
export function useSharedPassport(ownerId: string, enabled: boolean): PublicPassport | null {
  const [passport, setPassport] = useState<PublicPassport | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    publicPassport(ownerId).then(
      (p) => live && setPassport(p.visibility === "selected" && p.entries.length > 0 ? p : null),
      // The profile stands without it, so a failure looks the same as nothing shared.
      () => live && setPassport(null),
    );
    return () => {
      live = false;
    };
  }, [ownerId, enabled]);
  return enabled ? passport : null;
}

/** Someone else's Passport tab: only what the API says they share, read-only. */
export function SharedPassport({ passport }: { passport: PublicPassport }) {
  const [open, setOpen] = useState<PassportRow | null>(null);
  const entry = open?.itemType === "entry" ? passport.entries.find((e) => e.id === open.id) : undefined;
  const certificate = open?.itemType === "record" ? passport.certificates.find((c) => c.id === open.id) : undefined;
  return (
    <div className={styles.passport}>
      <PassportViews rows={publicRows(passport)} onOpen={setOpen} />
      {open && (
        <PassportDialog title={SECTION[open.section].label} onClose={() => setOpen(null)}>
          {entry && <EntryDetails entry={entry} />}
          {certificate && (
            <div className={styles.details}>
              <div className={styles.marks}>
                <SourceTag verified />
              </div>
              <CertificateCard c={certificate} />
            </div>
          )}
        </PassportDialog>
      )}
    </div>
  );
}
