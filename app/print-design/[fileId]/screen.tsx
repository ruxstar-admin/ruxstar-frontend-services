"use client";

import { useState } from "react";
import { Designer, type PrintChoices } from "@/components/print/Designer";
import styles from "@/components/print/print.module.css";
import order from "@/components/shop/order.module.css";
import type { DesignToken } from "@/lib/print-design";

export function DesignScreen({ fileId, token, choices }: { fileId: string; token: DesignToken; choices: PrintChoices }) {
  const [done, setDone] = useState(false);
  return (
    <main className={styles.standalone}>
      {done ? (
        <div className={order.section} role="status">
          <h1 className={order.title}>Your design is saved</h1>
          <p className={order.small}>Close this page to go back to your order in the Ruxstar app.</p>
        </div>
      ) : (
        <Designer fileId={fileId} token={token} choices={choices} onDone={() => setDone(true)} />
      )}
    </main>
  );
}
