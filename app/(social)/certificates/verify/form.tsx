"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { verifyHref } from "@/components/certificates/CertificateCard";
import { Button, Input } from "@/components/ui";
import { CREDENTIAL_ID } from "@/lib/api/colleges";
import styles from "@/components/certificates/certificates.module.css";

/** Type a credential ID, like RX-7K2M-9QHD-W4TP, and open its check. */
export function VerifyForm({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [id, setId] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        const value = id.trim().toUpperCase();
        if (!CREDENTIAL_ID.test(value)) return setError("Letters, numbers and dashes, like RX-7K2M-9QHD-W4TP.");
        setError(null);
        router.push(verifyHref(value));
      }}
    >
      <Input
        label="Credential ID"
        value={id}
        maxLength={24}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        placeholder="RX-7K2M-9QHD-W4TP"
        error={error ?? undefined}
        onChange={(e) => setId(e.target.value)}
      />
      <Button type="submit">Check</Button>
    </form>
  );
}
