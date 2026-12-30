"use client";

import { useState } from "react";
import { PersonSearch } from "@/components/team/PersonSearch";
import { Button } from "@/components/ui";
import { PriceLine } from "@/components/stays/pieces";
import { formError, type ProfileCard } from "@/lib/api/account";
import { shareBed, unshareBed, type StayReservation } from "@/lib/api/stays";
import { roomText } from "@/lib/stays";
import order from "@/components/shop/order.module.css";

const NONE: ReadonlySet<string> = new Set();

function BedRow({ stay, bed, title, canShare, onChanged }: { stay: StayReservation; bed: { id: string }; title: string; canShare: boolean; onChanged: (next: StayReservation) => void }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<ProfileCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shared = stay.shares.find((s) => s.bedId === bed.id);

  const run = async (action: () => Promise<StayReservation>) => {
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
    <div className={order.panel}>
      <strong>{title}</strong>
      {shared && <span className={order.small}>{`Shared with ${shared.name}${shared.username ? ` (@${shared.username})` : ""}`}</span>}
      {canShare && open && (
        <PersonSearch
          picked={picked}
          onPick={setPicked}
          taken={NONE}
          error={error ?? undefined}
          words={{ find: "Who is this bed for", picked: "Sharing with", note: "They see the place, dates, room and bed. Not the price, and only you can change the booking." }}
        />
      )}
      {canShare && (
        <div className={order.actions}>
          {open ? (
            <>
              <Button loading={busy} disabled={!picked?.username} onClick={() => void run(() => shareBed(stay.id, bed.id, picked!.username!))}>
                Share bed details
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
                Not now
              </Button>
            </>
          ) : shared ? (
            <Button variant="ghost" loading={busy} onClick={() => void run(() => unshareBed(stay.id, bed.id))}>
              Stop sharing
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setOpen(true)}>
              Share with someone on Ruxstar
            </Button>
          )}
        </div>
      )}
      {error && !open && (
        <p className={order.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Every bed of a stay, each shareable with the person it's for. Same as the app. */
export function BookedBeds({ stay, onChanged }: { stay: StayReservation; onChanged: (next: StayReservation) => void }) {
  const canShare = stay.status === "confirmed" || stay.status === "moved_in";
  if (!canShare && stay.guests < 2) return null;
  return (
    <section className={order.section} aria-labelledby="beds-title">
      <h2 id="beds-title" className={order.overline}>
        {stay.guests > 1 ? `Your ${stay.guests} beds` : "Your bed"}
      </h2>
      {stay.rooms.flatMap((r) =>
        r.beds.map((b) => (
          <BedRow key={b.id} stay={stay} bed={b} title={r.kind === "private" ? r.name : `${r.name} · bed ${b.label}`} canShare={canShare} onChanged={onChanged} />
        )),
      )}
    </section>
  );
}

/** What each room costs, when there's more than one bed. */
export function RoomPrices({ stay, one }: { stay: Pick<StayReservation, "rooms" | "guests" | "price">; one: string }) {
  if (stay.guests < 2) return <PriceLine label={one} amount={stay.price.items} />;
  return (
    <>
      {stay.rooms.map((r) => (
        <PriceLine key={r.id} label={roomText(r)} amount={r.items} />
      ))}
    </>
  );
}
