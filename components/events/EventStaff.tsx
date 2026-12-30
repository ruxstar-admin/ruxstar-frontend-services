"use client";

import { useState } from "react";
import { Avatar } from "@/components/profile/Avatar";
import { Button, Icon, Tag } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { eventStaff, getDeskEvent, removeStaff, staffHistory, type DeskEvent, type EventStaff } from "@/lib/api/events";
import { accessLine, dayText, staffCan, timeText } from "@/lib/events";
import { GatesForm } from "./GatesForm";
import { StaffForm } from "./StaffForm";
import styles from "./events.module.css";
import vendor from "@/components/vendor/vendor.module.css";
import team from "@/components/team/team.module.css";

function scansLine(m: EventStaff): string | null {
  const parts = [
    m.scans.let ? `${m.scans.let} let in` : null,
    m.scans.out ? `${m.scans.out} out` : null,
    m.scans.duplicates ? `${m.scans.duplicates} repeat scans` : null,
    m.scans.refused ? `${m.scans.refused} refused` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

function Member({ member, event, onEdit, onRemoved }: { member: EventStaff; event: DeskEvent; onEdit: () => void; onRemoved: (note: string) => void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gate = event.gate.gates.find((g) => g.id === member.gateId)?.name;
  const invited = member.status === "invited";

  const remove = async () => {
    setBusy(true);
    try {
      await removeStaff(event.id, member.id);
      onRemoved(`${member.person.name} can’t open this event any more.`);
    } catch (err) {
      setError(formError(err).message);
      setBusy(false);
    }
  };

  return (
    <li className={vendor.card}>
      <div className={team.inviteHead}>
        <Avatar name={member.person.name} url={member.person.avatar} size={40} />
        <span className={team.text}>
          <span className={team.name}>{member.person.name}</span>
          {member.person.username && <span className={team.line}>@{member.person.username}</span>}
        </span>
        <Tag tone={invited ? "warning" : member.dutySince ? "success" : "neutral"}>{invited ? "Invited" : member.dutySince ? "On duty" : "Off duty"}</Tag>
      </div>
      <span>{staffCan(member.permissions)}</span>
      <span className={vendor.muted}>{[gate ?? "Any gate", accessLine(member.from, member.until), member.signedIn ? "Phone connected" : null].filter(Boolean).join(" · ")}</span>
      {scansLine(member) && <span className={vendor.muted}>{scansLine(member)}</span>}
      {member.needsVerification && <span className={vendor.warn}>They must get verified before they can see guests or give refunds.</span>}
      {error && (
        <p className={vendor.error} role="alert">
          {error}
        </p>
      )}
      {member.canChange &&
        (asking ? (
          <div className={vendor.actions}>
            <Button variant="danger" loading={busy} onClick={() => void remove()}>
              {invited ? "Take back the invite" : "Remove them"}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setAsking(false)}>
              Keep them
            </Button>
          </div>
        ) : (
          <div className={vendor.actions}>
            <Button variant="secondary" onClick={onEdit} aria-label={`Change ${member.person.name}`}>
              Change
            </Button>
            <Button variant="ghost" onClick={() => setAsking(true)} aria-label={`Remove ${member.person.name}`}>
              Remove
            </Button>
          </div>
        ))}
    </li>
  );
}

function History({ eventId }: { eventId: string }) {
  const { data, error, reload } = useLoad(() => staffHistory(eventId), eventId);
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading rows={2} />;
  if (!data.length) return <p className={vendor.muted}>No changes yet.</p>;
  return (
    <ul className={vendor.rows}>
      {data.map((h) => (
        <li key={h.id} className={vendor.row}>
          <span className={vendor.rowText}>
            <span>{h.what}</span>
            <span className={vendor.rowLine}>{`${h.by} · ${dayText(h.at)}, ${timeText(h.at)}`}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Who works at one event and what each person can do there: add by username, tick, and remove at any time. Same as the app. */
export function EventStaffScreen({ id }: { id: string }) {
  const { data, error, reload } = useLoad(async () => {
    const [event, staff] = await Promise.all([getDeskEvent(id), eventStaff(id)]);
    return { event, staff };
  }, id);
  const [open, setOpen] = useState<"add" | "gates" | "history" | string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading rows={3} />;
  const { event, staff } = data;

  const done = (text: string) => {
    setNote(text);
    setOpen(null);
    reload();
  };
  const taken = new Set(staff.map((m) => m.person.id));
  const owner = event.mine === null;

  return (
    <div className={vendor.page}>
      <Back href={`/gate/${id}`}>{event.title}</Back>
      <h1 className={vendor.title}>Event staff</h1>
      <p className={vendor.intro}>People you add see only this event, and only what you tick.</p>
      {note && (
        <p className={team.success} role="status">
          {note}
        </p>
      )}

      {open === "add" ? (
        <StaffForm event={event} taken={taken} onDone={done} onClose={() => setOpen(null)} />
      ) : (
        <div className={vendor.actions}>
          <Button icon={<Icon name="plus" size={16} />} onClick={() => setOpen("add")}>
            Add staff
          </Button>
          {owner && (
            <Button variant="secondary" icon={<Icon name="shield" size={16} />} onClick={() => setOpen("gates")}>
              Gates and exits
            </Button>
          )}
        </div>
      )}
      {open === "gates" && <GatesForm eventId={id} gate={event.gate} onDone={() => done("Gates saved.")} onClose={() => setOpen(null)} />}

      {staff.length === 0 ? (
        open !== "add" && <p className={vendor.muted}>No one yet. Add the people who will scan tickets or help at the event.</p>
      ) : (
        <ul className={styles.passes} data-list>
          {staff.map((m) =>
            open === m.id ? (
              <li key={m.id}>
                <StaffForm event={event} member={m} taken={taken} onDone={done} onClose={() => setOpen(null)} />
              </li>
            ) : (
              <Member key={m.id} member={m} event={event} onEdit={() => setOpen(m.id)} onRemoved={done} />
            ),
          )}
        </ul>
      )}

      <div>
        <button type="button" className={vendor.link} aria-expanded={open === "history"} onClick={() => setOpen(open === "history" ? null : "history")}>
          {open === "history" ? "Hide changes" : "Who changed what"}
        </button>
      </div>
      {open === "history" && <History eventId={id} />}
    </div>
  );
}
