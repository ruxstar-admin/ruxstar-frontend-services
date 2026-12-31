"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { Button, Segmented, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { assignCase, caseReviewers, caseWork, type CaseKind, type CaseReviewer, type CaseWork } from "@/lib/api/admin";
import { newIdempotencyKey } from "@/lib/api/client";
import { exact } from "@/lib/time";
import { useCan } from "./AdminFrame";
import { styles } from "./parts";

const ACT: Record<CaseKind, "kyc.review" | "reports.act" | "orders.manage"> = {
  kyc: "kyc.review",
  post: "reports.act",
  person: "reports.act",
  review: "reports.act",
  objection: "orders.manage",
};

/** Who is on these cases and whether they are late. Asks only about ones it doesn't know yet; the queue works without it. */
export function useCaseWork(kind: CaseKind, ids: string[]) {
  const [known, setKnown] = useState<Record<string, CaseWork>>({});
  const asked = useRef(new Set<string>());
  const wanted = ids.join(",");
  useEffect(() => {
    const fresh = wanted.split(",").filter((id) => id && !asked.current.has(id)).slice(0, 100);
    if (!fresh.length) return;
    fresh.forEach((id) => asked.current.add(id));
    caseWork(kind, fresh).then(
      (list) => setKnown((now) => ({ ...now, ...Object.fromEntries(list.map((w) => [w.id, w])) })),
      () => fresh.forEach((id) => asked.current.delete(id)),
    );
  }, [kind, wanted]);
  const set = useCallback((w: CaseWork) => setKnown((now) => ({ ...now, [w.id]: w })), []);
  return { known, set };
}

/** On a case's row: late, serious, and who has it. */
export function CaseTags({ work }: { work: CaseWork | undefined }) {
  if (!work) return null;
  return (
    <>
      {work.late ? <Tag tone="danger">Late</Tag> : work.severity === "high" && <Tag tone="warning">Serious</Tag>}
      {work.assignee && <Tag tone="neutral">{work.assignee.name}</Tag>}
    </>
  );
}

/** Inside an open case: decide-by time, and giving it to someone. Saves at once. Same as the app. */
export function CaseAssign({ kind, work, onChange }: { kind: CaseKind; work: CaseWork | undefined; onChange: (next: CaseWork) => void }) {
  const id = useId();
  const me = useMe();
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canAct = useCan(ACT[kind]);
  const [people, setPeople] = useState<CaseReviewer[] | null>(null);
  const [busy, setBusy] = useState(false);
  const caseId = work?.id;

  useEffect(() => {
    if (!caseId || !canAct) return;
    let live = true;
    caseReviewers(kind, caseId).then(
      (list) => live && setPeople(list),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [kind, caseId, canAct]);

  if (!work?.dueAt) return null;
  const now = work.assignee?.id ?? "";

  async function give(to: string | null) {
    setBusy(true);
    try {
      const next = await assignCase(kind, work!.id, to, newIdempotencyKey());
      onChange(next);
      toast(next.assignee ? `Given to ${next.assignee.name}.` : "Nobody has it now.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.reason}>
      <p className={styles.muted}>
        {work.late ? `Late. It was due by ${exact(work.dueAt)}, and a senior person is told.` : `Decide by ${exact(work.dueAt)}. After that a senior person is told.`}
      </p>
      {canAct ? (
        <>
          <label className={styles.label} htmlFor={id}>
            Assigned to
          </label>
          <select id={id} className={styles.select} value={now} disabled={busy || !people} onChange={(e) => void give(e.target.value || null)}>
            <option value="">Nobody</option>
            {work.assignee && !people?.some((p) => p.id === now) && <option value={now}>{work.assignee.name}</option>}
            {(people ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {`${p.name} (${p.title})`}
              </option>
            ))}
          </select>
          {me && now !== me.id && people?.some((p) => p.id === me.id) && (
            <div>
              <Button variant="ghost" disabled={busy} onClick={() => void give(me.id)}>
                Assign to me
              </Button>
            </div>
          )}
        </>
      ) : (
        <p className={styles.muted}>{`Assigned to ${work.assignee?.name ?? "nobody"}`}</p>
      )}
    </div>
  );
}

const WHOSE = [
  { value: "all", label: "Everyone's" },
  { value: "mine", label: "Mine" },
] as const;

/** Every waiting case, or only the ones given to you. */
export function MineFilter({ mine, onChange }: { mine: boolean; onChange: (mine: boolean) => void }) {
  return <Segmented label="Assigned to" options={WHOSE} value={mine ? "mine" : "all"} onChange={(v) => onChange(v === "mine")} />;
}
