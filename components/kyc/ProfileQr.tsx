"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui";
import { QrCode } from "./QrCode";
import styles from "./kyc.module.css";

/** Only the QR code to someone's public profile, to hold up for others to scan: no card number, Aadhaar or PAN. Same as the app. */
export function ProfileQr({ name, profileUrl, open, onClose }: { name: string; profileUrl: string; open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog ref={dialog} className={styles.qrDialog} aria-label="Your profile QR code" onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {open && (
        <div className={styles.qrBody}>
          <strong className={styles.qrName}>{name}</strong>
          <span className={styles.qrVerified}>Verified on Ruxstar</span>
          <QrCode value={profileUrl} size={264} label={`QR code to ${name}'s public profile`} />
          <span className={styles.qrVerified}>Scan to open the public profile</span>
          <Button block onClick={onClose}>
            Close
          </Button>
        </div>
      )}
    </dialog>
  );
}
