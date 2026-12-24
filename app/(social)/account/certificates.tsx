"use client";

import Link from "next/link";
import { useState } from "react";
import { CertificateCard } from "@/components/certificates/CertificateCard";
import certificates from "@/components/certificates/certificates.module.css";
import { usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Skeleton, Switch, useToast } from "@/components/ui";
import { formError, isSignedOut } from "@/lib/api/account";
import { myCertificates, showCertificate, type MyCertificate } from "@/lib/api/colleges";
import styles from "./account.module.css";

/** Certificates colleges issued you. New ones stay off your profile until you show them. */
export function CertificatesPanel({ username, onSignedOut }: { username: string; onSignedOut: () => void }) {
  const toast = useToast();
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(myCertificates);
  const [saving, setSaving] = useState<string | null>(null);

  const toggle = async (c: MyCertificate, shown: boolean) => {
    const swap = (next: MyCertificate) => setItems((list) => list.map((x) => (x.id === c.id ? next : x)));
    swap({ ...c, shown });
    setSaving(c.id);
    try {
      swap(await showCertificate(c.id, shown));
    } catch (err) {
      swap(c);
      if (isSignedOut(err)) return onSignedOut();
      toast(formError(err).message, "danger");
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className={styles.panel}>
        <Skeleton height={96} radius={14} />
      </div>
    );
  }
  if (error) {
    return (
      <div className={styles.failed} role="alert">
        <p>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className={`${styles.panel} ${styles.devices}`}>
        <div className={styles.device}>
          <p className={styles.muted}>When your college issues you a certificate on Ruxstar, it shows up here.</p>
          <ButtonLink href="/certificates/verify" variant="secondary">
            Check one
          </ButtonLink>
        </div>
      </div>
    );
  }
  const shown = items.filter((c) => c.shown).length;
  return (
    <div className={styles.panel}>
      <p className={styles.muted}>
        {shown === 0 ? (
          "None are on your profile yet."
        ) : (
          <>
            {`${shown} of ${items.length}${hasMore ? "+" : ""} on `}
            <Link href={`/u/${username}#certificates`} className={styles.inlineLink}>
              your profile
            </Link>
            .
          </>
        )}
      </p>
      <ul className={certificates.list}>
        {items.map((c) => (
          <li key={c.id} id={`certificate-${c.id}`}>
            <CertificateCard c={c}>
              <Switch checked={c.shown} disabled={saving === c.id} onChange={(next) => void toggle(c, next)}>
                Show on my profile
              </Switch>
            </CertificateCard>
          </li>
        ))}
      </ul>
      {hasMore && (
        <Button variant="secondary" loading={loadingMore} onClick={more}>
          Show more
        </Button>
      )}
    </div>
  );
}
