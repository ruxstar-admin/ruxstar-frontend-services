"use client";

import { useCallback, useEffect, useState } from "react";
import { Needs, useCan } from "@/components/admin/AdminFrame";
import { Failed, MoreFailed, Rows, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, Card, Icon, Input, Segmented, Skeleton, Switch, Tag, useToast } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import {
  addShareRule,
  RULE_MODULES,
  RULE_NOTE_MAX,
  RULE_VALUE_MAX,
  SCOPE_LABEL,
  SCOPES,
  shareRules,
  type RuleScope,
} from "@/lib/api/colleges";
import { moduleLabel } from "@/lib/institutions";
import { ago, exact } from "@/lib/time";
import { windowText, type Dated, matchOf, percentOk, RuleDetail } from "./rule";

const SHOW = [
  { value: "current", label: "Current" },
  { value: "removed", label: "Removed" },
] as const;

const VALUE_HINT: Record<Exclude<RuleScope, "module">, { label: string; placeholder: string; ok: (v: string) => boolean; error: string }> = {
  business: { label: "Business id", placeholder: "From the business's page in Businesses", ok: (v) => /^[a-f0-9]{24}$/i.test(v), error: "A 24-character business id." },
  pincode: { label: "Pincode", placeholder: "500032", ok: (v) => /^[1-9]\d{5}$/.test(v), error: "A 6-digit pincode." },
  city: { label: "City", placeholder: "Hyderabad", ok: (v) => v.length >= 2, error: "At least 2 letters." },
  state: { label: "State", placeholder: "Telangana", ok: (v) => v.length >= 2, error: "At least 2 letters." },
};

function AddRule({ onAdded }: { onAdded: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [scope, setScope] = useState<RuleScope>("module");
  const [value, setValue] = useState("");
  const [percent, setPercent] = useState("");
  const [active, setActive] = useState(true);
  const [note, setNote] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const windowOk = !from || !to || new Date(from) < new Date(to);
  const hint = scope === "module" ? null : VALUE_HINT[scope];
  const typed = value.trim();
  const valueOk = scope === "module" ? (RULE_MODULES as readonly string[]).includes(typed) : !!hint?.ok(typed);

  const add = async () => {
    setBusy(true);
    try {
      const added = await addShareRule({
        scope,
        value: typed,
        percent: Number(percent),
        active,
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(from ? { effectiveFrom: new Date(from).toISOString() } : {}),
        ...(to ? { effectiveTo: new Date(to).toISOString() } : {}),
      });
      onAdded();
      setValue("");
      setPercent("");
      setActive(true);
      setNote("");
      setFrom("");
      setTo("");
      toast(`${SCOPE_LABEL[added.scope]} rule added. ${from || to ? "Shares released while it is in force use it." : "Shares released from now on use it."}`, "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card as="section" padding="lg" className={styles.group}>
      <h2 className={styles.subtitle}>Add a rule</h2>
      <Segmented
        label="Matches"
        options={SCOPES.map((s) => ({ value: s.value, label: s.label }))}
        value={scope}
        onChange={(next) => {
          setScope(next);
          setValue("");
        }}
      />
      <p className={styles.muted}>{SCOPES.find((s) => s.value === scope)?.line}</p>
      {scope === "module" ? (
        <select className={styles.select} aria-label="Module" value={value} onChange={(e) => setValue(e.target.value)}>
          <option value="">Choose a module</option>
          {RULE_MODULES.map((m) => (
            <option key={m} value={m}>
              {moduleLabel(m)}
            </option>
          ))}
        </select>
      ) : (
        hint && (
          <Input
            label={hint.label}
            value={value}
            maxLength={RULE_VALUE_MAX}
            placeholder={hint.placeholder}
            inputMode={scope === "pincode" ? "numeric" : undefined}
            error={typed && !valueOk ? hint.error : undefined}
            onChange={(e) => setValue(e.target.value)}
          />
        )
      )}
      <Input
        label="Share of Ruxstar's commission"
        type="number"
        inputMode="numeric"
        min={0}
        max={100}
        suffix="%"
        value={percent}
        hint="0% shares nothing on matching purchases."
        error={percent && !percentOk(percent) ? "A whole number from 0 to 100." : undefined}
        onChange={(e) => setPercent(e.target.value)}
      />
      <Switch checked={active} onChange={setActive} description={active ? "Used from now on." : "Saved, but skipped until you switch it on."}>
        On
      </Switch>
      <Input label="In force from (optional)" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
      <Input label="In force until (optional)" type="datetime-local" value={to} error={windowOk ? undefined : "The start has to be before the end."} onChange={(e) => setTo(e.target.value)} />
      <TextArea label="Note (optional, for the Ruxstar team)" value={note} max={RULE_NOTE_MAX} onChange={setNote} />
      <div>
        <Button loading={busy} disabled={!valueOk || !percentOk(percent) || !windowOk} onClick={() => void add()}>
          Add rule
        </Button>
      </div>
    </Card>
  );
}

function RuleList({ scope, removed }: { scope: RuleScope | ""; removed: boolean }) {
  const onSignedOut = useOnSignedOut();
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback((cursor?: string) => shareRules({ ...(scope ? { scope } : {}), ...(removed ? { removed: true } : {}) }, cursor), [scope, removed]);
  const { items: list, setItems, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={4} />;
  if (error && list.length === 0) return <Failed error={error} onRetry={reload} />;
  if (list.length === 0) return <p className={styles.empty}>{removed ? "No removed rules." : "No rules. Every college gets its own share."}</p>;

  return (
    <ul className={styles.list}>
      {list.map((r) => {
        const expanded = open === r.id;
        return (
          <li key={r.id} className={styles.item} data-open={expanded || undefined}>
            <button type="button" className={styles.row} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : r.id)}>
              <span className={styles.whoRow}>
                <span className={styles.name}>{`${r.percent}% · ${matchOf(r)}`}</span>
                <span className={`${styles.muted} ${styles.line}`}>{[SCOPE_LABEL[r.scope], windowText((r as typeof r & Dated).effectiveFrom, (r as typeof r & Dated).effectiveTo), `version ${r.version}`, r.note].filter((part) => part && part !== "Any time").join(" · ")}</span>
              </span>
              {!r.active && !r.removed && <Tag>Off</Tag>}
              <time className={styles.time} dateTime={r.updatedAt} title={exact(r.updatedAt)}>
                {ago(r.updatedAt)}
              </time>
              <Icon name="chevron-down" size={20} className={styles.chevron} />
            </button>
            {expanded && (
              <RuleDetail
                id={r.id}
                onChanged={(next) =>
                  setItems((all) => (next ? all.map((x) => (x.id === next.id ? { ...x, ...next } : x)) : all.filter((x) => x.id !== r.id)))
                }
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

/** Ruxstar's share rules: what share of its commission every college gets, by module, business or place. */
export function ShareRulesScreen() {
  const canManage = useCan("institutions.manage");
  const [show, setShow] = useState<"current" | "removed">("current");
  const [scope, setScope] = useState<RuleScope | "">("");
  const [added, setAdded] = useState(0);

  return (
    <Needs need="institutions.view">
      <div className={styles.page}>
        <h1 className={styles.title}>Share rules</h1>
        <p className={styles.muted}>
          A college gets a share of Ruxstar&apos;s commission (never the platform fee) on what its linked students buy. A rule sets that share for every
          college on matching purchases. The most specific active rule wins: <strong>business</strong>, then <strong>pincode</strong>, <strong>city</strong>,{" "}
          <strong>state</strong> and <strong>module</strong>; with none, the college&apos;s own share is used. Place is where the selling business is. Event
          tickets have no rules. Changes apply to shares released from now on, and statements name the rule version that set each share.
        </p>
        {canManage && <AddRule onAdded={() => setAdded((n) => n + 1)} />}
        <div className={styles.toolbar}>
          <Segmented label="Show" options={SHOW} value={show} onChange={setShow} />
          <select className={styles.select} aria-label="Matches" value={scope} onChange={(e) => setScope(e.target.value as RuleScope | "")}>
            <option value="">Every kind</option>
            {SCOPES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <RuleList key={`${show}:${scope}:${added}`} scope={scope} removed={show === "removed"} />
      </div>
    </Needs>
  );
}
