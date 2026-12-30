"use client";

import { useState } from "react";
import { Button, Icon } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { money } from "@/lib/api/shops";
import { extendBooking, getExtension, type Extension, type TurfBooking } from "@/lib/api/turf";
import { rangeText } from "@/lib/turf";
import { useActionKey } from "./desk";
import order from "@/components/shop/order.module.css";

/** Adding the next free slot to a game that's booked: its own booking, paid on its own. Same as the app. */
export function PlayLonger({ item }: { item: TurfBooking }) {
  const [next, setNext] = useState<Extension | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();

  const look = async () => {
    setBusy(true);
    setFailure(null);
    try {
      setNext(await getExtension(item.id));
    } catch (err) {
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const extend = async (slot: NonNullable<Extension["slot"]>, total: number) => {
    setBusy(true);
    setFailure(null);
    try {
      const { booking, checkoutUrl } = await extendBooking(
        item.id,
        { startAt: slot.startAt, expectedTotal: total, returnTo: `${window.location.origin}/bookings` },
        key.keyFor(`${slot.startAt}|${total}`),
      );
      key.settle();
      window.location.assign(checkoutUrl || `/bookings/${booking.id}`);
    } catch (err) {
      key.settle(err);
      setNext(null);
      setFailure(formError(err).message);
      setBusy(false);
    }
  };

  return (
    <div className={order.news}>
      <strong>Play longer</strong>
      {!next ? (
        <p className={order.small}>See if the next slot is free and add it to this game.</p>
      ) : next.slot ? (
        <p className={order.small}>
          {`${rangeText(next.slot.start, next.slot.end)} is free for ${money(next.total)}${next.platformFee ? `, including a ${money(next.platformFee)} platform fee` : ""}. It’s its own booking. ${next.refundRule}`}
        </p>
      ) : (
        <p className={order.small}>{next.why ?? "The next slot isn’t free."}</p>
      )}
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <div className={order.actions}>
        {next?.slot ? (
          <Button loading={busy} onClick={() => void extend(next.slot!, next.total)}>
            {`Add it and pay ${money(next.total)}`}
          </Button>
        ) : (
          <Button variant="secondary" icon={<Icon name="refresh" size={16} />} loading={busy} onClick={() => void look()}>
            {next ? "Check again" : "Check the next slot"}
          </Button>
        )}
      </div>
    </div>
  );
}
