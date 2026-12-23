"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Managed, NotVerifiedNote } from "@/components/institutions/manage";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, useToast } from "@/components/ui";
import { Failed, Loading, TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { approveRequest, joinRequests, rejectRequest, type Institution, type StudentLink } from "@/lib/api/institutions";
import { REASON_MAX, studentDetails } from "@/lib/institutions";
import { ago, exact } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

function Request({ institution, link, onDone }: { institution: Institution; link: StudentLink; onDone: (message: string) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const key = useRef(newIdempotencyKey());
  const open = institution.status === "verified";

  const run = async (kind: "approve" | "reject") => {
    setBusy(kind);
    try {
      if (kind === "approve") await approveRequest(institution.id, link.id, key.current);
      else await rejectRequest(institution.id, link.id, reason.trim() || undefined, key.current);
      key.current = newIdempotencyKey();
      onDone(kind === "approve" ? `${link.user.name} is linked as a student and was told.` : `Turned down. ${link.user.name} was told.`);
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(null);
    }
  };

  const details = studentDetails(link);
  return (
    <li className={vendor.card}>
      <div className={vendor.row}>
        <Avatar name={link.user.name} url={link.user.avatarUrl} size={44} />
        <span className={vendor.rowText}>
          <Link href={`/u/${link.user.username ?? link.user.id}`} className={vendor.rowTitle}>
            {link.user.name}
          </Link>
          <span className={vendor.muted} title={exact(link.requestedAt)}>
            {`${details ?? "No roll number or course given"} · asked ${ago(link.requestedAt)}`}
          </span>
        </span>
      </div>
      {rejecting ? (
        <div className={vendor.form}>
          <TextArea label="Why? (optional, they see it)" value={reason} max={REASON_MAX} placeholder="For example: we couldn't find this roll number." onChange={setReason} />
          <div className={vendor.actions}>
            <Button variant="danger" loading={busy === "reject"} onClick={() => void run("reject")}>
              Turn down
            </Button>
            <Button variant="ghost" disabled={busy !== null} onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className={vendor.actions}>
          <Button loading={busy === "approve"} disabled={!open || busy !== null} onClick={() => void run("approve")}>
            Approve
          </Button>
          <Button variant="secondary" disabled={!open || busy !== null} onClick={() => setRejecting(true)}>
            Turn down
          </Button>
        </div>
      )}
    </li>
  );
}

function Requests({ institution }: { institution: Institution }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => joinRequests(institution.id, cursor), [institution.id]);
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={2} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={vendor.muted}>No one is waiting. Students who ask to join show up here, and you hear about each one.</p>;
  return (
    <>
      <ul className={styles.list}>
        {items.map((link) => (
          <Request
            key={link.id}
            institution={institution}
            link={link}
            onDone={(message) => {
              toast(message, "success");
              setItems((list) => list.filter((x) => x.id !== link.id));
            }}
          />
        ))}
      </ul>
      {hasMore && (
        <div>
          <Button variant="secondary" loading={loadingMore} onClick={more}>
            Show more
          </Button>
        </div>
      )}
    </>
  );
}

/** Students waiting to be linked, newest first, to approve or turn down with a reason they see. */
export function RequestsScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <h1 className={vendor.title}>Join requests</h1>
          <NotVerifiedNote institution={i} />
          <p className={vendor.faint}>A student is linked to one institution at a time: approving them here ends their link to any other.</p>
          <Requests institution={i} />
        </>
      )}
    </Managed>
  );
}
