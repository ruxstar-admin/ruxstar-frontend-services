"use client";

import { useState } from "react";
import { Button, Icon, Input, Switch } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { saveGates, type GateSetup } from "@/lib/api/events";
import vendor from "@/components/vendor/vendor.module.css";

const MAX_GATES = 20;

/** The event's gates, whether people are scanned out, and whether they can come back in. Same as the app. */
export function GatesForm({ eventId, gate, onDone, onClose }: { eventId: string; gate: GateSetup; onDone: (next: GateSetup) => void; onClose: () => void }) {
  const [gates, setGates] = useState<{ id?: string; name: string }[]>(gate.gates);
  const [exits, setExits] = useState(gate.exits);
  const [reentry, setReentry] = useState(gate.reentry);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const names = gates.map((g) => g.name.trim());
    if (names.some((n) => !n) || new Set(names.map((n) => n.toLowerCase())).size < names.length) return setError("Give each gate its own name.");
    setBusy(true);
    setError(null);
    try {
      onDone(await saveGates(eventId, { gates: gates.map((g) => ({ ...(g.id ? { id: g.id } : {}), name: g.name.trim() })), exits, reentry: exits && reentry }));
    } catch (err) {
      setError(formError(err).message);
      setBusy(false);
    }
  };

  return (
    <section className={vendor.card} aria-label="Gates">
      <h2 className={vendor.section}>Gates and exits</h2>
      <p className={vendor.muted}>Small event with one entrance? You can leave this empty.</p>
      {gates.map((g, i) => (
        <div key={g.id ?? `new${i}`} className={vendor.spread}>
          <Input label={`Gate ${i + 1}`} value={g.name} maxLength={40} placeholder="e.g. Main gate" onChange={(e) => setGates((all) => all.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
          <button type="button" className={vendor.iconButton} aria-label={`Remove gate ${i + 1}`} onClick={() => setGates((all) => all.filter((_, j) => j !== i))}>
            <Icon name="trash" size={18} />
          </button>
        </div>
      ))}
      {gates.length < MAX_GATES && (
        <div>
          <Button variant="secondary" icon={<Icon name="plus" size={16} />} onClick={() => setGates((all) => [...all, { name: "" }])}>
            Add a gate
          </Button>
        </div>
      )}
      <div className={vendor.switches}>
        <Switch checked={exits} onChange={setExits} description="Know how many are inside. A ticket can’t be used again while its holder is inside">
          Scan people out
        </Switch>
        <Switch checked={exits && reentry} onChange={setReentry} disabled={!exits} description="People who were scanned out can enter again with the same ticket">
          Let them come back in
        </Switch>
      </div>
      {error && (
        <p className={vendor.error} role="alert">
          {error}
        </p>
      )}
      <div className={vendor.actions}>
        <Button loading={busy} onClick={() => void save()}>
          Save
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </section>
  );
}
