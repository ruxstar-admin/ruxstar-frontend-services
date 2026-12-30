"use client";

import { useState } from "react";
import { PersonSearch } from "@/components/team/PersonSearch";
import { Button } from "@/components/ui";
import { formError, type ProfileCard } from "@/lib/api/account";
import { shareTicket, unshareTicket, type TicketOrder, type TicketView } from "@/lib/api/events";
import order from "@/components/shop/order.module.css";

const NONE: ReadonlySet<string> = new Set();

/** Giving one ticket to someone on Ruxstar: they're told and see it in their own account. Same as the app. */
export function ShareWithPerson({ ticket, orderId, onChanged }: { ticket: TicketView; orderId: string; onChanged: (order: TicketOrder) => void }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<ProfileCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<TicketOrder>) => {
    setBusy(true);
    setError(null);
    try {
      onChanged(await action());
      setOpen(false);
      setPicked(null);
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={order.section}>
      {ticket.sharedWith ? (
        <>
          <p className={order.small}>{`Shared with ${ticket.sharedWith.name}${ticket.sharedWith.username ? ` (@${ticket.sharedWith.username})` : ""}. You both see it; only you can cancel.`}</p>
          <Button variant="ghost" loading={busy} onClick={() => void run(() => unshareTicket(orderId, ticket.id))}>
            Stop sharing
          </Button>
        </>
      ) : open ? (
        <>
          <PersonSearch
            picked={picked}
            onPick={setPicked}
            taken={NONE}
            error={error ?? undefined}
            words={{ find: "Who is this ticket for", picked: "Sharing with", note: "They’re told, and the ticket shows in their account too. Only you can cancel." }}
          />
          <div className={order.actions}>
            <Button loading={busy} disabled={!picked?.username} onClick={() => void run(() => shareTicket(orderId, ticket.id, picked!.username!))}>
              Share ticket
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
              Not now
            </Button>
          </div>
        </>
      ) : (
        <Button variant="ghost" onClick={() => setOpen(true)}>
          Share with someone on Ruxstar
        </Button>
      )}
      {error && !open && (
        <p className={order.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
