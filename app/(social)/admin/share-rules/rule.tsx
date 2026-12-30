"use client";

import Link from "next/link";
import { useState } from "react";
import { useCan } from "@/components/admin/AdminFrame";
import { Failed, Fact, date, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Input, Skeleton, Switch, Tag, useToast } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { changeShareRule, removeShareRule, RULE_NOTE_MAX, SCOPE_LABEL, shareRule, type RulePatch, type ShareRule, type ShareRuleDetail } from "@/lib/api/colleges";
import { moduleLabel } from "@/lib/institutions";
import { exact } from "@/lib/time";

export const percentOk = (text: string) => /^\d{1,3}$/.test(text.trim()) && Number(text) <= 100;

export type Dated = { effectiveFrom?: string | null; effectiveTo?: string | null };

const localValue = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const toIso = (value: string) => (value ? new Date(value).toISOString() : null);

export const windowText = (from?: string | null, to?: string | null) => {
  if (!from && !to) return "Any time";
  if (from && to) return `${date(from)} – ${date(to)}`;
  return from ? `From ${date(from)}` : `Until ${date(to ?? "")}`;
};

/** What the rule matches, in words: "Gyms", "Hyderabad", "500032" or the business's name. */
export function matchOf(r: Pick<ShareRule, "scope" | "value" | "label" | "business">) {
  if (r.scope === "module") return moduleLabel(r.value);
  if (r.scope === "business") return r.business ? `${r.business.name} (${moduleLabel(r.business.module)})` : r.value;
  return r.label;
}

function Editor({ r, onSaved, onCancel }: { r: ShareRuleDetail; onSaved: (r: ShareRuleDetail) => void; onCancel: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [percent, setPercent] = useState(String(r.percent));
  const [active, setActive] = useState(r.active);
  const [note, setNote] = useState(r.note ?? "");
  const dated = r as ShareRuleDetail & Dated;
  const [from, setFrom] = useState(localValue(dated.effectiveFrom));
  const [to, setTo] = useState(localValue(dated.effectiveTo));
  const [busy, setBusy] = useState(false);
  const fromIso = toIso(from);
  const toIsoValue = toIso(to);
  const windowOk = !fromIso || !toIsoValue || fromIso < toIsoValue;
  const body: RulePatch = {
    ...(percentOk(percent) && Number(percent) !== r.percent ? { percent: Number(percent) } : {}),
    ...(active !== r.active ? { active } : {}),
    ...(note.trim() !== (r.note ?? "") ? { note: note.trim() || null } : {}),
    ...(from !== localValue(dated.effectiveFrom) ? { effectiveFrom: fromIso } : {}),
    ...(to !== localValue(dated.effectiveTo) ? { effectiveTo: toIsoValue } : {}),
  };
  const changed = Object.keys(body).length > 0;

  const save = async () => {
    setBusy(true);
    try {
      const saved = await changeShareRule(r.id, body);
      onSaved(saved);
      toast(`Saved as version ${saved.version}. Shares released from now on use it.`, "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.group}>
      <Input
        label="Share of Ruxstar's commission"
        type="number"
        inputMode="numeric"
        min={0}
        max={100}
        suffix="%"
        value={percent}
        error={percentOk(percent) ? undefined : "A whole number from 0 to 100."}
        onChange={(e) => setPercent(e.target.value)}
      />
      <Switch checked={active} onChange={setActive} description={active ? "Used on matching purchases." : "Skipped; the next rule that matches is used instead."}>
        On
      </Switch>
      <TextArea label="Note (for the Ruxstar team)" value={note} max={RULE_NOTE_MAX} onChange={setNote} />
      <Input label="In force from (optional)" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
      <Input label="In force until (optional)" type="datetime-local" value={to} error={windowOk ? undefined : "The start has to be before the end."} onChange={(e) => setTo(e.target.value)} />
      <div className={styles.actions}>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button loading={busy} disabled={!changed || !percentOk(percent) || !windowOk} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </div>
  );
}

/** A share rule's facts and every version of it, with changing and removing it for `institutions.manage`. */
export function RuleDetail({ id, onChanged }: { id: string; onChanged?: (r: ShareRule | null) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("institutions.manage");
  const { data: r, error, reload, setData } = useLoad(() => shareRule(id), id);
  const [mode, setMode] = useState<"view" | "edit" | "remove">("view");
  const [busy, setBusy] = useState(false);

  if (error && !r) return <Failed error={error} onRetry={reload} />;
  if (!r) return <Skeleton height={200} radius={14} />;

  const remove = async () => {
    setBusy(true);
    try {
      const removed = await removeShareRule(r.id);
      setData(removed);
      setMode("view");
      onChanged?.(null);
      toast("Removed. Shares released from now on skip it.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.detail}>
      <dl className={styles.facts}>
        <Fact label="Matches" value={`${SCOPE_LABEL[r.scope]}: ${matchOf(r)}`} />
        {r.business && <Fact label="Business" value={<Link href={`/admin/businesses/${r.business.id}`}>{r.business.name} ›</Link>} />}
        <Fact label="Share" value={`${r.percent}% of Ruxstar's commission`} />
        <Fact label="In force" value={windowText((r as ShareRuleDetail & Dated).effectiveFrom, (r as ShareRuleDetail & Dated).effectiveTo)} />
        <Fact label="State" value={r.removed ? "Removed" : r.active ? "On" : "Off"} warn={r.removed || !r.active} />
        <Fact label="Version" value={`${r.version}, by ${r.by.name} on ${date(r.updatedAt)}`} />
        {r.note && <Fact label="Note" value={r.note} />}
      </dl>

      {canManage &&
        !r.removed &&
        (mode === "edit" ? (
          <Editor
            r={r}
            onCancel={() => setMode("view")}
            onSaved={(saved) => {
              setData(saved);
              setMode("view");
              onChanged?.(saved);
            }}
          />
        ) : mode === "remove" ? (
          <div className={styles.group}>
            <p className={styles.muted}>Remove this rule? Shares released from now on fall back to the next rule that matches, or each college&apos;s own share. Shares already made keep it.</p>
            <div className={styles.actions}>
              <Button variant="ghost" disabled={busy} onClick={() => setMode("view")}>
                Keep it
              </Button>
              <Button variant="danger" loading={busy} onClick={() => void remove()}>
                Remove
              </Button>
            </div>
          </div>
        ) : (
          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => setMode("remove")}>
              Remove
            </Button>
            <Button variant="secondary" onClick={() => setMode("edit")}>
              Change
            </Button>
          </div>
        ))}

      <section className={styles.group}>
        <h3 className={styles.subtitle}>Versions</h3>
        <ul className={styles.list}>
          {r.versions.map((v) => (
            <li key={v.version} className={styles.row}>
              <span className={styles.whoRow}>
                <span className={styles.name}>
                  {`Version ${v.version}: ${v.percent}%`} {!v.active && <Tag>Off</Tag>} {!v.endedAt && !r.removed && <Tag tone="success">Current</Tag>}
                </span>
                <span className={`${styles.muted} ${styles.line}`} title={exact(v.at)}>
                  {[`${v.by.name}, ${date(v.at)}`, v.endedAt && `until ${date(v.endedAt)}`, windowText((v as typeof v & Dated).effectiveFrom, (v as typeof v & Dated).effectiveTo), v.note].filter((part) => part && part !== "Any time").join(" · ")}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
