"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Needs, useCan } from "@/components/admin/AdminFrame";
import { Failed, Fact, MoreFailed, ReasonForm, Rows, date, styles } from "@/components/admin/parts";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, Icon, Segmented, Skeleton, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import {
  AMBASSADOR_STATUS,
  approveAmbassador,
  consoleAmbassadors,
  decideAmbassador,
  POSITION_LABEL,
  type AmbassadorStatus,
  type ConsoleAmbassador,
} from "@/lib/api/colleges";
import { ago, exact } from "@/lib/time";

const TABS: { value: AmbassadorStatus; label: string }[] = [
  { value: "applied", label: "To decide" },
  { value: "approved", label: "Ambassadors" },
  { value: "rejected", label: "Turned down" },
  { value: "removed", label: "Removed" },
  { value: "withdrawn", label: "Withdrawn" },
  { value: "ended", label: "Ended" },
];

function Detail({ a, onChanged }: { a: ConsoleAmbassador; onChanged: (next: ConsoleAmbassador) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("institutions.manage");
  const [asking, setAsking] = useState<"reject" | "remove" | null>(null);
  const [busy, setBusy] = useState<"approve" | "reject" | "remove" | null>(null);

  const run = async (action: "approve" | "reject" | "remove", reason = "") => {
    setBusy(action);
    try {
      const next = action === "approve" ? await approveAmbassador(a.id) : await decideAmbassador(a.id, action, reason);
      setAsking(null);
      // The list rows carry the institution; the answers don't.
      onChanged({ ...a, ...next });
      toast(
        action === "approve"
          ? `${a.user.name} is ${a.institution.name}'s ${POSITION_LABEL[a.position].toLowerCase()} now, and was told.`
          : action === "reject"
            ? `Turned down. ${a.user.name} was told why and can apply again.`
            : `${a.user.name} is no longer an ambassador, and was told why.`,
        "success",
      );
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={styles.detail}>
      <dl className={styles.facts}>
        <Fact label="College" value={<Link href={`/admin/institutions/${a.institution.id}`}>{`${a.institution.name} ›`}</Link>} />
        <Fact label="Position" value={POSITION_LABEL[a.position]} />
        <Fact label="Applied" value={date(a.createdAt)} />
        {a.decidedAt && <Fact label="Decided" value={date(a.decidedAt)} />}
        {a.endedAt && <Fact label="Ended" value={date(a.endedAt)} />}
        <Fact label="Account" value={<Link href={`/admin/users/${a.user.id}`}>{`${a.user.username ? `@${a.user.username}` : a.user.name} ›`}</Link>} />
        <Fact
          label="Backed by its representatives"
          value={a.endorsements.length ? a.endorsements.map((e) => e.user.name).join(", ") : "No one yet"}
          warn={!a.endorsements.length}
        />
      </dl>

      <section className={styles.group}>
        <h3 className={styles.subtitle}>Their pitch</h3>
        <p className={styles.text}>{a.pitch}</p>
      </section>

      {a.reason && <p className={styles.muted}>{`Reason they saw: ${a.reason}`}</p>}

      {canManage &&
        (asking ? (
          <ReasonForm
            prompt={asking === "reject" ? "Why not? They will see this and can apply again." : "Why are you removing them? They will see this."}
            placeholder={asking === "reject" ? "For example: we need someone in their final year." : "For example: they haven't posted in months."}
            confirm={asking === "reject" ? "Turn down" : "Remove"}
            busy={busy === asking}
            onCancel={() => setAsking(null)}
            onSubmit={(reason) => run(asking, reason)}
          />
        ) : a.status === "applied" ? (
          <div className={styles.actions}>
            <Button variant="secondary" disabled={!!busy} onClick={() => setAsking("reject")}>
              Turn down
            </Button>
            <Button loading={busy === "approve"} disabled={!!busy} icon={<Icon name="check" size={18} />} onClick={() => void run("approve")}>
              Approve
            </Button>
          </div>
        ) : a.status === "approved" ? (
          <div className={styles.actions}>
            <Button variant="danger" disabled={!!busy} onClick={() => setAsking("remove")}>
              Remove from position
            </Button>
          </div>
        ) : null)}
    </div>
  );
}

function Queue({ status, institutionId }: { status: AmbassadorStatus; institutionId?: string }) {
  const onSignedOut = useOnSignedOut();
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback((cursor?: string) => consoleAmbassadors({ status, ...(institutionId ? { institutionId } : {}) }, cursor), [status, institutionId]);
  const { items, setItems, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<ConsoleAmbassador>(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={4} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>{status === "applied" ? "No applications waiting. Students who apply show up here." : "No one here."}</p>;

  return (
    <ul className={styles.list}>
      {items.map((a) => {
        const expanded = open === a.id;
        const tag = AMBASSADOR_STATUS[a.status];
        return (
          <li key={a.id} className={styles.item} data-open={expanded || undefined}>
            <button type="button" className={styles.row} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : a.id)}>
              <Avatar name={a.user.name} url={a.user.avatarUrl} size={44} />
              <span className={styles.whoRow}>
                <span className={styles.name}>{a.user.name}</span>
                <span className={`${styles.muted} ${styles.line}`}>{`${POSITION_LABEL[a.position]} · ${a.institution.name}`}</span>
              </span>
              {a.endorsements.length > 0 && <Tag tone="success">{`Backed ×${a.endorsements.length}`}</Tag>}
              {status !== "applied" && <Tag tone={tag.tone}>{tag.label}</Tag>}
              <time className={styles.time} dateTime={a.createdAt} title={exact(a.createdAt)}>
                {ago(a.createdAt)}
              </time>
              <Icon name="chevron-down" size={20} className={styles.chevron} />
            </button>
            {expanded && (
              <Detail
                a={a}
                onChanged={(next) => {
                  setOpen(null);
                  setItems((list) => (next.status === status ? list.map((x) => (x.id === next.id ? next : x)) : list.filter((x) => x.id !== next.id)));
                }}
              />
            )}
          </li>
        );
      })}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </ul>
  );
}

/** Campus ambassador applications by status, for every college or one (`institutionId`). */
export function AmbassadorsScreen({ institutionId }: { institutionId?: string }) {
  const [status, setStatus] = useState<AmbassadorStatus>("applied");
  return (
    <Needs need="institutions.view">
      <div className={styles.page}>
        <div className={styles.head}>
          <h1 className={styles.title}>Campus ambassadors</h1>
          <Segmented label="Show" options={TABS} value={status} onChange={setStatus} />
        </div>
        <p className={styles.muted}>
          One ambassador per position at each college, and one position each. Linked students apply; the college&apos;s representatives back the
          ones they trust. Event leads and content creators can post in the college community and run its events.
        </p>
        {institutionId && (
          <p className={styles.muted}>
            For one college only. <Link href="/admin/ambassadors">See every college</Link>
          </p>
        )}
        <Queue key={`${status}:${institutionId ?? ""}`} status={status} institutionId={institutionId} />
      </div>
    </Needs>
  );
}
