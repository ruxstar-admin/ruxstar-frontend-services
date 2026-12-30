"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Icon } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { answerEventInvite, deskEvents, eventInvites, type EventInvite } from "@/lib/api/events";
import { accessLine, STAFF_PERMISSIONS, whenLine } from "@/lib/events";
import team from "@/components/team/team.module.css";
import styles from "@/components/vendor/vendor.module.css";

function Invite({ invite, onAnswered }: { invite: EventInvite; onAnswered: (accepted: boolean) => void }) {
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const answer = async (accept: boolean) => {
    setBusy(accept ? "accept" : "decline");
    setError(null);
    try {
      await answerEventInvite(invite.id, accept);
      onAnswered(accept);
    } catch (err) {
      setError(formError(err).message);
      setBusy(null);
    }
  };
  const access = accessLine(invite.from, invite.until);
  return (
    <section className={team.invite}>
      <span className={team.text}>
        <span className={team.name}>{invite.event.title}</span>
        <span className={team.line}>{`${invite.event.by} · ${whenLine(invite.event.startsAt, invite.event.endsAt)}${invite.event.venueName ? ` · ${invite.event.venueName}` : ""}`}</span>
      </span>
      <p>
        You&apos;d be able to:{" "}
        {STAFF_PERMISSIONS.filter((p) => invite.permissions.includes(p.key))
          .map((p) => p.label.toLowerCase())
          .join(", ")}
      </p>
      {(invite.gate || access) && <p className={team.muted}>{[invite.gate ? `Only ${invite.gate}` : null, access].filter(Boolean).join(" · ")}</p>}
      {error && (
        <p className={team.error} role="alert">
          {error}
        </p>
      )}
      <div className={team.buttons}>
        <Button variant="secondary" loading={busy === "decline"} disabled={!!busy} onClick={() => void answer(false)}>
          Decline
        </Button>
        <Button loading={busy === "accept"} disabled={!!busy} onClick={() => void answer(true)}>
          Accept
        </Button>
      </div>
    </section>
  );
}

/** On the Work page: events you're asked to help at, and the ones you already do. Shows nothing when there are none. Same as the app. */
export function EventInvites({ onNote }: { onNote: (note: string) => void }) {
  const { data, reload } = useLoad(async () => {
    const [invites, desk] = await Promise.all([eventInvites(), deskEvents()]);
    return { invites, events: desk.items.filter((e) => e.mine) };
  });
  if (!data) return null;
  return (
    <>
      {data.invites.length > 0 && (
        <>
          <h2 className={team.section}>Asked to help at an event</h2>
          {data.invites.map((invite) => (
            <Invite
              key={invite.id}
              invite={invite}
              onAnswered={(accepted) => {
                onNote(accepted ? `You’re on the staff of ${invite.event.title}.` : "Invite declined.");
                reload();
              }}
            />
          ))}
        </>
      )}
      {data.events.length > 0 && (
        <>
          <h2 className={team.section}>Events you work at</h2>
          <ul className={styles.rows}>
            {data.events.map((e) => (
              <li key={e.id}>
                <Link href={`/gate/${e.id}`} className={team.member}>
                  <span className={team.text}>
                    <span className={team.name}>{e.title}</span>
                    <span className={team.line}>{whenLine(e.startsAt, e.endsAt)}</span>
                  </span>
                  <Icon name="chevron-right" size={18} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
