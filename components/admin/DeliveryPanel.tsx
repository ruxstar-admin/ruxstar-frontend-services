"use client";

import { useEffect, useState } from "react";
import { useCan } from "@/components/admin/AdminFrame";
import { Failed, Fact, ReasonForm, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { useActionKey } from "@/components/stays/desk";
import { Button, Skeleton, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { actOnDelivery, getDelivery, type DeliveryAct, type DeliveryKind, type StaffDeliveryDetail } from "@/lib/api/admin";
import { money } from "@/lib/api/shops";
import { cancelText, canStop, orderStatusText, triesText, tripStatusText, tripWho } from "@/lib/deliveries";
import { exact } from "@/lib/time";

const DONE: Record<DeliveryAct["do"], string> = {
  assign: "Sent. The shop and the customer have been told.",
  stop: "Trip stopped. The rider and the shop have been told.",
  "ask-shop": "The shop has been asked to deliver it.",
};

/** One order's trips for the Ruxstar team: who had it, why a trip stopped, and sending it again. */
export function DeliveryPanel({ kind, id, onChanged }: { kind: DeliveryKind; id: string; onChanged?: (after: StaffDeliveryDetail) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("orders.manage");
  const key = useActionKey();
  const [d, setD] = useState<StaffDeliveryDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);

  useEffect(() => {
    let live = true;
    getDelivery(kind, id).then(
      (next) => live && setD(next),
      (err) => live && !onSignedOut(err) && setError(err),
    );
    return () => {
      live = false;
    };
  }, [kind, id, attempt, onSignedOut]);

  if (error)
    return (
      <Failed
        error={error}
        onRetry={() => {
          setError(null);
          setAttempt((n) => n + 1);
        }}
      />
    );
  if (!d) return <Skeleton height={180} radius={12} />;

  const act = async (name: string, what: DeliveryAct) => {
    setBusy(name);
    try {
      const after = await actOnDelivery(kind, id, what, key.keyFor(JSON.stringify([id, d.trip?.id, what])));
      key.settle();
      setD(after);
      setStopping(false);
      toast(DONE[what.do], "success");
      onChanged?.(after);
    } catch (err) {
      key.settle(err);
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(null);
    }
  };

  const { partner, team } = d.options;
  return (
    <div className={styles.detail}>
      <dl className={styles.facts}>
        <Fact label="Order" value={orderStatusText(d.orderStatus)} />
        <Fact label="Rider trip" value={tripStatusText(d.trip)} warn={d.trip?.status === "cancelled"} />
        <Fact label="Tries" value={triesText(d.partnerTriesLeft)} warn={d.partnerTriesLeft === 0} />
      </dl>
      {d.trips.map((t) => (
        <p key={t.id} className={styles.note}>
          {[tripWho(t), cancelText(t) ?? tripStatusText(t), exact(t.cancel?.at ?? t.timeline.at(-1)!.at)].join(" · ")}
        </p>
      ))}
      <p className={styles.muted}>{`Next: ${d.next}`}</p>
      {!canManage && <p className={styles.note}>This needs the “Refund and settle orders” permission.</p>}
      {canManage && stopping && (
        <ReasonForm
          prompt="Stop this trip? The rider and the shop read your reason."
          placeholder="For example: the rider isn’t answering."
          confirm="Stop the trip"
          busy={busy === "stop"}
          onSubmit={(reason) => void act("stop", { do: "stop", reason })}
          onCancel={() => setStopping(false)}
        />
      )}
      {canManage && !stopping && (
        <div className={styles.actions}>
          {d.options.canAssign && (
            <>
              <Button loading={busy === "partner"} disabled={!partner.available || busy !== null} onClick={() => void act("partner", { do: "assign", body: { carrier: "partner" } })}>
                Send a Ruxstar partner
              </Button>
              {team
                .filter((t) => t.ready)
                .map((t) => (
                  <Button key={t.placeId} variant="secondary" loading={busy === t.placeId} disabled={busy !== null} onClick={() => void act(t.placeId, { do: "assign", body: { carrier: "team", placeId: t.placeId } })}>
                    {`Send ${t.name}`}
                  </Button>
                ))}
              <Button variant="secondary" loading={busy === "shop"} disabled={busy !== null} onClick={() => void act("shop", { do: "ask-shop" })}>
                Ask the shop to deliver
              </Button>
            </>
          )}
          {canStop(d.trip) && (
            <Button variant="danger" onClick={() => setStopping(true)}>
              Stop this trip
            </Button>
          )}
        </div>
      )}
      {canManage && d.options.canAssign && (
        <p className={styles.muted}>
          {partner.available
            ? `${partner.online} partners online. ${money(partner.pay)} comes out of the shop’s share. The customer pays nothing more.`
            : partner.reason}
        </p>
      )}
    </div>
  );
}
