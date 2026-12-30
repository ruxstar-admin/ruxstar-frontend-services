"use client";

import { useRef, useState } from "react";
import { PersonSearch } from "@/components/team/PersonSearch";
import { Button, Input, Switch } from "@/components/ui";
import type { ProfileCard } from "@/lib/api/account";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { addStaff, changeStaff, type DeskEvent, type EventStaff, type StaffPermission } from "@/lib/api/events";
import { fromIst, istParts, STAFF_PERMISSIONS } from "@/lib/events";
import vendor from "@/components/vendor/vendor.module.css";

const toField = (iso: string | null | undefined) => {
  if (!iso) return "";
  const { day, time } = istParts(iso);
  return `${day}T${time}`;
};
const fromField = (value: string) => (value ? fromIst(value.slice(0, 10), value.slice(11, 16)) : null);

/** Adding someone to an event, or changing what they can do: ticks, and a gate and times only if wanted. Same as the app. */
export function StaffForm({
  event,
  member,
  taken,
  onDone,
  onClose,
}: {
  event: DeskEvent;
  member?: EventStaff;
  taken: ReadonlySet<string>;
  onDone: (note: string) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<ProfileCard | null>(null);
  const [permissions, setPermissions] = useState<StaffPermission[]>(member?.permissions ?? ["scan.entry"]);
  const [gateId, setGateId] = useState(member?.gateId ?? "");
  const [from, setFrom] = useState(toField(member?.from));
  const [until, setUntil] = useState(toField(member?.until));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const name = member?.person.name ?? picked?.name ?? "";
  const offered = STAFF_PERMISSIONS.filter((p) => (p.key !== "scan.exit" || event.gate.exits || permissions.includes(p.key)) && (event.can.includes(p.key) || permissions.includes(p.key)));

  const toggle = (key: StaffPermission, on: boolean) => setPermissions((all) => (on ? [...all, key] : all.filter((p) => p !== key)));

  const save = async () => {
    if (!member && !picked) return setError("Pick who to add first.");
    if (!permissions.length) return setError("Tick at least one thing they can do.");
    if (from && until && until <= from) return setError("Their access must end after it starts.");
    setBusy(true);
    setError(null);
    const body = { permissions, gateId: gateId || null, from: fromField(from), until: fromField(until) };
    try {
      if (member) await changeStaff(event.id, member.id, body);
      else await addStaff(event.id, { ...body, username: picked!.username! }, attempt.current);
      onDone(member ? `Saved what ${name} can do.` : `Invite sent to ${name}. They can start once they accept it in Work.`);
    } catch (err) {
      setError(formError(err).message);
      if (!keepIdempotencyKey(err)) attempt.current = newIdempotencyKey();
      setBusy(false);
    }
  };

  return (
    <section className={vendor.card} aria-label={member ? `Change ${name}` : "Add staff"}>
      <h2 className={vendor.section}>{member ? name : "Add staff"}</h2>
      {!member && (
        <PersonSearch
          picked={picked}
          onPick={setPicked}
          taken={taken}
          words={{ find: "Who to add", picked: "Adding", note: "They get an invite and see only what you tick, for this event only.", taken: "On the staff" }}
        />
      )}
      <div className={vendor.field}>
        <span className={vendor.label}>What they can do</span>
        <div className={vendor.switches}>
          {offered.map((p) => (
            <Switch key={p.key} checked={permissions.includes(p.key)} onChange={(on) => toggle(p.key, on)} description={p.detail} disabled={!event.can.includes(p.key)}>
              {p.label}
            </Switch>
          ))}
        </div>
      </div>
      {event.gate.gates.length > 0 && (
        <div className={vendor.field}>
          <label className={vendor.label} htmlFor="staff-gate">
            Gate (optional)
          </label>
          <select id="staff-gate" className={vendor.select} value={gateId} onChange={(e) => setGateId(e.target.value)}>
            <option value="">Any gate</option>
            {event.gate.gates.map((g) => (
              <option key={g.id} value={g.id}>
                {`Only ${g.name}`}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className={vendor.pair} data-even>
        <Input label="Access starts (optional)" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="Access ends (optional)" type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} />
      </div>
      <p className={vendor.faint}>Times are India time. Leave them empty and access works until the event is over or you remove them.</p>
      {error && (
        <p className={vendor.error} role="alert">
          {error}
        </p>
      )}
      <div className={vendor.actions}>
        <Button loading={busy} onClick={() => void save()}>
          {member ? "Save" : "Send invite"}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </section>
  );
}
