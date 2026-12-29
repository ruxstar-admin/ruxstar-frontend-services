"use client";

import { useEffect, useState } from "react";
import { useCan } from "@/components/admin/AdminFrame";
import { CourierClaims } from "@/components/admin/CourierClaims";
import { CourierPrices } from "@/components/admin/CourierPrices";
import { Failed, Fact, ReasonForm, styles } from "@/components/admin/parts";
import { ParcelForm } from "@/components/shop/Sending";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { useActionKey } from "@/components/stays/desk";
import { Button, ButtonLink, Input, Skeleton, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { actOnDelivery, getDelivery, type CourierSlip, type DeliveryAct, type DeliveryKind, type StaffDeliveryDetail } from "@/lib/api/admin";
import type { Parcel } from "@/lib/api/orders";
import { money } from "@/lib/api/shops";
import { cancelText, canStop, courierHasIt, LATE_TEXT, orderStatusText, proofText, ratingText, slipProblem, triesText, tripStatusText, tripWho } from "@/lib/deliveries";
import { dueText, failedText, sendingText } from "@/lib/sending";
import { exact } from "@/lib/time";

const DONE: Record<DeliveryAct["do"], string> = {
  claim: "Claim saved.",
  "claim-close": "Claim closed.",
  "courier-attempt": "Done. The courier and the shop have been told.",
  assign: "Sent. The shop and the customer have been told.",
  stop: "Trip stopped. The rider and the shop have been told.",
  "ask-shop": "The shop has been asked to deliver it.",
  courier: "Saved. The shop and the customer can see the tracking number.",
  "courier-delivered": "Marked delivered. The shop and the customer have been told.",
  "courier-back": "Taken back. Send it another way now.",
  automatic: "Started. It goes to whoever can take it first.",
  "courier-book": "Courier booked. The shop has been told to print the label.",
  "courier-cancel": "Courier cancelled. The charge is back in the shop's share.",
  handle: "Saved. The rest of the team can see it.",
};

/** The courier company, tracking number and link, for a parcel the team booked itself. */
function CourierForm({ start, busy, onSubmit, onCancel }: { start: StaffDeliveryDetail["courier"]; busy: boolean; onSubmit: (slip: CourierSlip) => void; onCancel: () => void }) {
  const [slip, setSlip] = useState({ name: start?.name ?? "", reference: start?.reference ?? "", trackingUrl: start?.trackingUrl ?? "" });
  const [problem, setProblem] = useState<string | null>(null);
  const set = (part: Partial<typeof slip>) => {
    setSlip((s) => ({ ...s, ...part }));
    setProblem(null);
  };
  return (
    <form
      className={styles.reason}
      onSubmit={(e) => {
        e.preventDefault();
        const wrong = slipProblem(slip);
        if (wrong) setProblem(wrong);
        else onSubmit({ name: slip.name.trim(), reference: slip.reference.trim(), trackingUrl: slip.trackingUrl.trim() || null });
      }}
    >
      <p className={styles.muted}>Book the parcel with the courier first. This only records it here: nothing is booked or paid.</p>
      <Input label="Courier company" value={slip.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} placeholder="For example: Shiprocket, Blue Dart" autoComplete="off" />
      <Input label="Tracking number" value={slip.reference} onChange={(e) => set({ reference: e.target.value })} maxLength={40} autoComplete="off" />
      <Input label="Tracking link (optional)" value={slip.trackingUrl} onChange={(e) => set({ trackingUrl: e.target.value })} maxLength={500} placeholder="https://" inputMode="url" autoComplete="off" />
      {problem && (
        <p className={styles.muted} role="alert">
          {problem}
        </p>
      )}
      <div className={styles.actions}>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          {start ? "Save tracking" : "Send by courier"}
        </Button>
      </div>
    </form>
  );
}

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
  const [form, setForm] = useState<"courier" | "back" | "retry" | "return" | "parcel" | "cancel" | "weigh" | "prices" | null>(null);
  const [parcel, setParcel] = useState<Parcel>();
  const me = useMe()?.id;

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
      setForm(null);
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
  const byCourier = courierHasIt(d);
  const sending = d.sending ? sendingText(d.sending) : null;
  return (
    <div className={styles.detail}>
      <dl className={styles.facts}>
        <Fact label="Order" value={orderStatusText(d.orderStatus)} />
        {d.courier ? <Fact label="Courier" value={`${d.courier.name} · ${d.courier.reference}`} /> : <Fact label="Rider trip" value={tripStatusText(d.trip)} warn={d.trip?.status === "cancelled"} />}
        {d.courier?.due && <Fact label="Arrival" value={dueText(d.courier.due)!} />}
        {d.courier?.failed && <Fact label="Problem" value={failedText(d.courier.failed)!} warn />}
        {d.proof && <Fact label="Proof of delivery" value={proofText(d.proof.how)} warn={d.proof.how === "none"} />}
        {d.rating && <Fact label="Customer’s delivery rating" value={ratingText(d.rating)} warn={d.rating.stars < 3} />}
        <Fact label="Tries" value={triesText(d.partnerTriesLeft)} warn={d.partnerTriesLeft === 0} />
        <Fact label="Looked after by" value={d.handler ? d.handler.name : "Nobody yet"} />
        {d.late && <Fact label="Late" value={LATE_TEXT} warn />}
      </dl>
      {d.trips.map((t) => (
        <p key={t.id} className={styles.note}>
          {[tripWho(t), cancelText(t) ?? tripStatusText(t), exact(t.cancel?.at ?? t.timeline.at(-1)!.at)].join(" · ")}
        </p>
      ))}
      {sending && <p className={styles.note}>{`${sending.title}. ${sending.line}`}</p>}
      <p className={styles.muted}>{`Next: ${d.next}`}</p>
      {d.proof?.url && (
        <div className={styles.actions}>
          <ButtonLink variant="secondary" href={d.proof.url} target="_blank" rel="noopener noreferrer">
            See the photo
          </ButtonLink>
        </div>
      )}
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
      {canManage && form === "courier" && (
        <CourierForm start={byCourier ? d.courier : null} busy={busy === "courier"} onSubmit={(body) => void act("courier", { do: "courier", body })} onCancel={() => setForm(null)} />
      )}
      {canManage && form === "parcel" && <ParcelForm busy={busy === "automatic"} submit="Send automatically" onSubmit={(parcel) => void act("automatic", { do: "automatic", parcel })} onCancel={() => setForm(null)} />}
      {canManage && form === "weigh" && (
        <ParcelForm
          busy={false}
          submit="See prices"
          onSubmit={(next) => {
            setParcel(next);
            setForm("prices");
          }}
          onCancel={() => setForm(null)}
        />
      )}
      {canManage && form === "prices" && (
        <CourierPrices
          kind={kind}
          id={id}
          parcel={parcel}
          busy={busy === "book"}
          onBook={(o) => void act("book", { do: "courier-book", courierId: o.id, charge: o.charge, ...(parcel ? { parcel } : {}) })}
          onCancel={() => setForm(null)}
        />
      )}
      {canManage && form === "cancel" && (
        <ReasonForm
          prompt="Cancel the courier? The shop reads your reason and gets the charge back."
          placeholder="For example: the customer changed the address."
          confirm="Cancel the courier"
          busy={busy === "cancel"}
          onSubmit={(reason) => void act("cancel", { do: "courier-cancel", reason })}
          onCancel={() => setForm(null)}
        />
      )}
      {canManage && form === "retry" && (
        <ReasonForm
          prompt="Ask the courier to try again? It goes out on the next working day. The courier and the shop read your note."
          placeholder="For example: the customer is home after 5 pm."
          confirm="Ask for another try"
          busy={busy === "attempt"}
          onSubmit={(reason) => void act("attempt", { do: "courier-attempt", answer: "retry", reason })}
          onCancel={() => setForm(null)}
        />
      )}
      {canManage && form === "return" && (
        <ReasonForm
          prompt="Send it back to the shop? The shop reads your reason and pays the return charge when it arrives."
          placeholder="For example: the customer doesn’t want it any more."
          confirm="Send it back"
          busy={busy === "attempt"}
          onSubmit={(reason) => void act("attempt", { do: "courier-attempt", answer: "return", reason })}
          onCancel={() => setForm(null)}
        />
      )}
      {canManage && form === "back" && (
        <ReasonForm
          prompt="Take it back from the courier? The shop reads your reason. Cancel the booking with the courier too."
          placeholder="For example: the courier couldn’t find the address."
          confirm="Take it back"
          busy={busy === "back"}
          onSubmit={(reason) => void act("back", { do: "courier-back", reason })}
          onCancel={() => setForm(null)}
        />
      )}
      {canManage && !stopping && !form && (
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
              <Button variant="secondary" loading={busy === "automatic"} disabled={busy !== null} onClick={() => (d.hasParcel || kind === "grocery" ? void act("automatic", { do: "automatic" }) : setForm("parcel"))}>
                Send automatically
              </Button>
              {kind !== "grocery" && (
                <Button variant="secondary" disabled={busy !== null} onClick={() => setForm(d.hasParcel || parcel ? "prices" : "weigh")}>
                  Compare couriers
                </Button>
              )}
              <Button variant="secondary" loading={busy === "shop"} disabled={busy !== null} onClick={() => void act("shop", { do: "ask-shop" })}>
                Ask the shop to deliver
              </Button>
              <Button variant="secondary" disabled={busy !== null} onClick={() => setForm("courier")}>
                Send by courier
              </Button>
            </>
          )}
          {d.attempt && (
            <>
              {d.attempt.canRetry && (
                <Button disabled={busy !== null} onClick={() => setForm("retry")}>
                  Ask for another try
                </Button>
              )}
              <Button variant="secondary" disabled={busy !== null} onClick={() => setForm("return")}>
                Send it back
              </Button>
            </>
          )}
          {byCourier && (
            <>
              <Button loading={busy === "delivered"} disabled={busy !== null} onClick={() => void act("delivered", { do: "courier-delivered" })}>
                Mark delivered
              </Button>
              {!d.sending?.courier && (
                <>
                  <Button variant="secondary" disabled={busy !== null} onClick={() => setForm("courier")}>
                    Change tracking
                  </Button>
                  <Button variant="danger" disabled={busy !== null} onClick={() => setForm("back")}>
                    Take it back
                  </Button>
                </>
              )}
            </>
          )}
          {d.sending?.courier?.canCancel && (
            <Button variant="danger" disabled={busy !== null} onClick={() => setForm("cancel")}>
              Cancel the courier
            </Button>
          )}
          {d.handler && d.handler.id === me ? (
            <Button variant="ghost" loading={busy === "handle"} disabled={busy !== null} onClick={() => void act("handle", { do: "handle", on: false })}>
              Stop looking after it
            </Button>
          ) : (
            <Button variant="ghost" loading={busy === "handle"} disabled={busy !== null} onClick={() => void act("handle", { do: "handle", on: true })}>
              I’m looking after this
            </Button>
          )}
          {canStop(d.trip) && (
            <Button variant="danger" onClick={() => setStopping(true)}>
              Stop this trip
            </Button>
          )}
        </div>
      )}
      <CourierClaims d={d} canManage={canManage} busy={busy !== null} act={(what) => act("claim", what)} />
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
