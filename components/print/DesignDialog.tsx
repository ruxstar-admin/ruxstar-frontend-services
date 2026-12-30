"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui";
import type { DesignToken, PrintDesign } from "@/lib/print-design";
import { Designer, type PrintChoices } from "./Designer";
import styles from "./print.module.css";

/** The design page over the checkout, so nothing filled in there is lost. */
export function DesignDialog({ fileId, token, choices, onDone, onClose }: { fileId: string; token: DesignToken; choices: PrintChoices; onDone: (design: PrintDesign) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog ref={dialog} className={styles.dialog} aria-label="Pages and colours" onClose={onClose}>
      <button type="button" className={styles.close} onClick={onClose}>
        <Icon name="arrow-left" size={18} /> Back to the order
      </button>
      <Designer fileId={fileId} token={token} choices={choices} onDone={onDone} />
    </dialog>
  );
}
