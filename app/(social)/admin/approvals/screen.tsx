"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAccess } from "@/components/admin/AdminFrame";
import { Failed, MoreFailed, ReasonForm, Rows, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, Segmented, Skeleton, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { decideApproval, listApprovals, type Approval } from "@/lib/api/admin";
import { newIdempotencyKey } from "@/lib/api/client";
import { approvalLabel, fieldLabel, fieldValue, isNew, shownChanges } from "@/lib/approvals";
import { ago, exact } from "@/lib/time";
import { MODULE_LABEL } from "../modules/labels";

const TABS: { value: Approval["status"]; label: string }[] = [
  { value: "pending", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];
const EMPTY = { pending: "Nothing is waiting for approval.", approved: "Nothing approved yet.", rejected: "Nothing rejected yet." };

function Request({ a, onDecided }: { a: Approval; onDecided: (a: Approval) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const { catalog } = useAccess();
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());
  const names = { modules: MODULE_LABEL, catalog };

  async function decide(approve: boolean, note?: string) {
    setBusy(true);
    try {
      onDecided(await decideApproval(a.id, approve, note, key.current));
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      key.current = newIdempotencyKey();
      setBusy(false);
    }
  }

  return (
    <li className={styles.item} data-open>
      <div className={styles.row}>
        <span className={styles.whoRow}>
          <span className={styles.name}>{approvalLabel(a, MODULE_LABEL)}</span>
          <span className={styles.muted}>Asked by {a.askedBy.name || "a team member"}</span>
        </span>
        {a.status !== "pending" && <Tag tone={a.status === "approved" ? "success" : "danger"}>{a.status === "approved" ? "Approved" : "Rejected"}</Tag>}
        <time className={styles.time} dateTime={a.askedAt} title={exact(a.askedAt)}>
          {ago(a.askedAt)}
        </time>
      </div>
      <div className={styles.detail}>
        <dl className={styles.facts}>
          {shownChanges(a).map((c) => (
            <div key={c.field}>
              <dt>{fieldLabel(c.field)}</dt>
              <dd>
                {!isNew(a) && `${fieldValue(c.field, c.from, names)} → `}
                <strong>{fieldValue(c.field, c.to, names)}</strong>
              </dd>
            </div>
          ))}
        </dl>
        <p className={styles.note}>{a.reason}</p>
        {a.decidedBy && a.decidedAt && (
          <p className={styles.muted}>
            {a.status === "approved" ? "Approved" : "Rejected"} by {a.decidedBy.name || "a team member"}, {exact(a.decidedAt)}
            {a.note ? `: ${a.note}` : ""}
          </p>
        )}
        {a.canDecide ? (
          rejecting ? (
            <ReasonForm
              prompt="Why are you rejecting it?"
              placeholder="The person who asked will read this."
              confirm="Reject"
              busy={busy}
              onCancel={() => setRejecting(false)}
              onSubmit={(note) => void decide(false, note)}
            />
          ) : (
            <div className={styles.actions}>
              <Button variant="ghost" disabled={busy} onClick={() => setRejecting(true)}>
                Reject
              </Button>
              <Button loading={busy} onClick={() => void decide(true)}>
                Approve
              </Button>
            </div>
          )
        ) : (
          a.status === "pending" && <p className={styles.muted}>Someone else has to decide this one.</p>
        )}
      </div>
    </li>
  );
}

function List({ status }: { status: Approval["status"] }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => listApprovals(status, cursor), [status]);
  const { items, setItems, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>{EMPTY[status]}</p>;
  return (
    <ul className={styles.list}>
      {items.map((a) => (
        <Request
          key={a.id}
          a={a}
          onDecided={(done) => {
            setItems((list) => list.filter((x) => x.id !== done.id));
            toast(done.status === "approved" ? "Approved. The change is made." : "Rejected. Nothing changed.", "success");
          }}
        />
      ))}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </ul>
  );
}

/** Sensitive changes staff asked for. Someone other than the person who asked decides. */
export function ApprovalsScreen() {
  const [status, setStatus] = useState<Approval["status"]>("pending");
  return (
    <div className={styles.page}>
      <div>
        <h1 className={styles.title}>Approvals</h1>
        <p className={styles.muted}>When staff give access, change commission or delivery settings, make or change a Ruxstar coupon, correct a business’s details, or release held money, a second person decides here.</p>
      </div>
      <Segmented label="Status" options={TABS} value={status} onChange={setStatus} />
      <List key={status} status={status} />
    </div>
  );
}
