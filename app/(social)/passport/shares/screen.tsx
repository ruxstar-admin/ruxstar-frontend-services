"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Empty } from "@/components/social/PostList";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Icon, Tag, useToast, type TagTone } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { passportShares, revokePassportShare, type PassportShare, type ShareStatus } from "@/lib/api/passport-shares";
import { plural } from "@/lib/institutions";
import { exact } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

const STATUS: Record<ShareStatus, { label: string; tone: TagTone }> = {
  scheduled: { label: "Not started", tone: "warning" },
  active: { label: "Open now", tone: "success" },
  expired: { label: "Expired", tone: "neutral" },
  revoked: { label: "Revoked", tone: "danger" },
};

function Share({ share: s, onRevoked }: { share: PassportShare; onRevoked: (next: PassportShare) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const live = s.status === "active" || s.status === "scheduled";

  const revoke = async () => {
    setBusy(true);
    try {
      onRevoked(await revokePassportShare(s.id));
      setAsking(false);
      toast("Revoked. The QR code and link stopped working.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={vendor.card}>
      <div className={vendor.spread}>
        <span className={vendor.rowText}>
          <span className={vendor.rowTitle}>{s.label ?? plural(s.entryIds.length + s.recordIds.length, "item")}</span>
          <span className={vendor.muted}>{`${exact(s.startsAt)} – ${exact(s.revokedAt ?? s.endsAt)}`}</span>
        </span>
        <Tag tone={STATUS[s.status].tone}>{STATUS[s.status].label}</Tag>
      </div>
      <p className={vendor.muted}>
        {[
          plural(s.entryIds.length + s.recordIds.length, "item"),
          s.allowDownload ? "files can be downloaded" : "view only",
          s.viewCount ? `opened ${plural(s.viewCount, "time")}, last ${exact(s.lastViewedAt ?? s.createdAt)}` : "not opened yet",
        ].join(" · ")}
      </p>
      {asking ? (
        <>
          <p className={vendor.muted}>Revoke it? The QR code and link stop working immediately, for people who have it open too. This can&apos;t be undone.</p>
          <div className={vendor.actions}>
            <Button variant="danger" loading={busy} onClick={() => void revoke()}>
              Revoke access
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setAsking(false)}>
              Keep it
            </Button>
          </div>
        </>
      ) : (
        <div className={vendor.actions}>
          {live && (
            <Button variant="secondary" onClick={() => setAsking(true)}>
              Revoke access
            </Button>
          )}
          <ButtonLink href={`/passport/access?share=${s.id}`} variant="ghost">
            Who opened it
          </ButtonLink>
        </div>
      )}
    </li>
  );
}

/** Temporary QR codes and links you made, newest first, to stop any of them. */
export function SharesScreen() {
  const me = useMe();
  const onSignedOut = useOnSignedOut();
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(passportShares);
  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  return (
    <div className={vendor.page}>
      <Back href={me ? `/u/${me.username ?? me.id}#passport` : "/feed"}>Passport</Back>
      <div className={vendor.head}>
        <h1 className={vendor.title}>Temporary links</h1>
        <ButtonLink href="/passport/shares/new" icon={<Icon name="plus" size={18} />}>
          Generate temporary QR
        </ButtonLink>
      </div>
      <p className={vendor.muted}>
        {"Each one shows only the items you picked, until it expires or you revoke it. To stop your college seeing your details, use "}
        <Link href="/passport/institutions">Manage institutions</Link>.
      </p>
      {loading ? (
        <Loading rows={2} />
      ) : error && items.length === 0 ? (
        <Failed error={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <Empty title="No temporary links yet">
          <p>Make one to show chosen records to someone for a short time.</p>
        </Empty>
      ) : (
        <ul className={styles.list}>
          {items.map((s) => (
            <Share key={s.id} share={s} onRevoked={(next) => setItems((all) => all.map((x) => (x.id === next.id ? next : x)))} />
          ))}
        </ul>
      )}
      {hasMore && (
        <div>
          <Button variant="secondary" loading={loadingMore} onClick={more}>
            Show more
          </Button>
        </div>
      )}
    </div>
  );
}
