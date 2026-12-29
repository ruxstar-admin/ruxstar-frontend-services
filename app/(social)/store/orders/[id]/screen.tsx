"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink, Icon, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { InvoiceLinks } from "@/components/invoices/InvoiceLinks";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { useActionKey } from "@/components/stays/desk";
import { Timeline } from "@/components/stays/pieces";
import { useStoreDesk } from "@/components/store/desk";
import { OrderLines, OrderPrice, ReturnCard } from "@/components/store/OrderPieces";
import { ReturnPhotos } from "@/components/store/ReturnPhotos";
import { CourierCard } from "@/components/shop/OrderParts";
import { ParcelForm } from "@/components/shop/Sending";
import type { Parcel } from "@/lib/sending";
import { StoreDelivery } from "@/components/store/StoreDelivery";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { money } from "@/lib/api/shops";
import { markUnavailable, STORE_API, type DeskOrder, type MoveTo } from "@/lib/api/store";
import { cancelledLine, DESK_STATUS, isMove, itemsText, momentText, moveAction, orderTimeline, PAYOUT_LABEL, plural, slotText, STORE_KIND, type StoreModule } from "@/lib/store";
import order from "@/components/shop/order.module.css";

/** While a rider has it, the trip's status changes without anyone here doing anything. */
const POLL_MS = 15_000;

type Busy = MoveTo | "cancel" | "approve" | "reject" | "received" | "unavailable" | null;
type Open = "cancel" | "reject" | "unavailable" | "parcel" | null;

function OrderView({ o, module, onChanged }: { o: DeskOrder; module: StoreModule; onChanged: (next: DeskOrder) => void }) {
  const { store, can } = useStoreDesk(o.business.id, module);
  const [open, setOpen] = useState<Open>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const key = useActionKey();
  const api = STORE_API[module];
  const kind = STORE_KIND[module];
  const status = DESK_STATUS[o.status];
  const cancelled = o.status === "cancelled";
  const moves = o.next.filter(isMove);
  const ret = o.return;
  const left = o.lines.filter((l) => !l.unavailable);
  const canMark = !!o.canMarkUnavailable && can("store.move");
  const marking = open === "unavailable";
  const everything = marking && picked.length > 0 && picked.length === left.length;

  const run = async (what: Exclude<Busy, null>, sig: string, act: (k: string) => Promise<DeskOrder>) => {
    setBusy(what);
    setFailure(null);
    try {
      onChanged(await act(key.keyFor(sig)));
      key.settle();
      setOpen(null);
      setText("");
      setPicked([]);
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(null);
    }
  };
  const move = (to: MoveTo, parcel?: Parcel) => run(to, `move:${o.id}:${to}:${JSON.stringify(parcel ?? null)}`, (k) => api.moveDeskOrder(o.id, to, k, parcel));
  /** Packing it asks for the parcel first when a courier may take it. */
  const pack = async () => {
    if (o.method === "pickup" || module === "grocery") return move("packed");
    setBusy("packed");
    setFailure(null);
    try {
      if ((await api.deskDeliveryOptions(o.id)).askParcel) return setOpen("parcel");
    } catch (err) {
      return setFailure(formError(err).message);
    } finally {
      setBusy(null);
    }
    return move("packed");
  };
  const cancel = () => run("cancel", `cancel:${o.id}:${text.trim()}`, (k) => api.cancelDeskOrder(o.id, text.trim(), k));
  const approve = () => run("approve", `approve:${o.id}`, (k) => api.decideDeskReturn(o.id, { decision: "approve" }, k));
  const reject = () => run("reject", `reject:${o.id}:${text.trim()}`, (k) => api.decideDeskReturn(o.id, { decision: "reject", note: text.trim() }, k));
  const received = () => run("received", `received:${o.id}`, (k) => api.receivedDeskReturn(o.id, undefined, k));
  const unavailable = () => {
    const lineIds = [...picked].sort();
    const note = text.trim();
    return run("unavailable", `unavailable:${o.id}:${lineIds.join(",")}:${note}`, (k) => markUnavailable(o.id, { lineIds, ...(note ? { note } : {}) }, k));
  };
  const toggle = (next: Open) => {
    setOpen((v) => (v === next ? null : next));
    setText("");
    setPicked([]);
    setFailure(null);
  };

  return (
    <div className={order.page}>
      <Back href={kind.deskStore(o.business.id)}>Orders</Back>
      <div className={order.titleRow}>
        <div>
          <h1 className={order.title}>{`#${o.orderNo} · ${o.customer.name}`}</h1>
          <p className={order.small}>{`${itemsText(o.lines)} · ${o.method === "pickup" ? "Pickup" : "Delivery"} · ${money(o.price.total)}`}</p>
          <p className={order.faint}>{`Ordered ${momentText(o.createdAt)}`}</p>
        </div>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>

      {o.customer.phone && (
        <ButtonLink href={`tel:${o.customer.phone}`} variant="secondary" icon={<Icon name="phone" size={16} />}>
          {`Call ${o.customer.phone}`}
        </ButtonLink>
      )}

      {o.status === "awaiting_payment" && (
        <div className={order.news}>
          <strong>Not paid yet</strong>
          <p className={order.small}>Nothing to do until the customer pays. Stock is only taken once they do.</p>
        </div>
      )}
      {cancelled && (
        <div className={order.news}>
          <strong>{cancelledLine(o, true, kind.word)}</strong>
          {o.cancellation?.reason && <p className={order.small}>{o.cancellation.reason}</p>}
        </div>
      )}

      {!cancelled && o.status !== "awaiting_payment" && <Timeline steps={orderTimeline(o, true, undefined, kind.word)} />}

      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}

      {open === "parcel" && (
        <ParcelForm
          busy={busy === "packed"}
          submit={moveAction("packed", o.method)}
          skip={{ label: `${moveAction("packed", o.method)} without it`, onSkip: () => void move("packed") }}
          onSubmit={(parcel) => void move("packed", parcel)}
          onCancel={() => setOpen(null)}
        />
      )}
      {open !== "parcel" && moves.length > 0 && can("store.move") && (
        <div className={order.actions}>
          {moves.map((to, i) => (
            <Button key={to} size="lg" variant={i === 0 ? "primary" : "secondary"} loading={busy === to} disabled={!!busy} onClick={() => void (to === "packed" ? pack() : move(to))}>
              {moveAction(to, o.method)}
            </Button>
          ))}
        </div>
      )}
      {o.status === "paid" && o.acceptBy && <p className={order.small}>{`Accept by ${momentText(o.acceptBy)}, or the customer is refunded.`}</p>}

      {o.slot && !cancelled && (
        <div className={order.panel}>
          <span className={order.overline}>Deliver</span>
          <p className={order.small}>{slotText(o.slot)}</p>
        </div>
      )}

      {o.courier && (o.status === "out_for_delivery" || o.status === "delivered") && <CourierCard courier={o.courier} delivered={o.status === "delivered"} />}
      <StoreDelivery order={o} canManage={can("store.move")} onChanged={onChanged} module={module} />

      {ret && (
        <ReturnCard ret={ret} lines={o.lines} forShop word={kind.word}>
          <ReturnPhotos module={module} orderId={o.id} viewer="desk" status={ret.status} />
        </ReturnCard>
      )}
      {ret?.status === "requested" && can("store.returns") && (
        <div className={order.panel}>
          <strong>Take it back?</strong>
          <p className={order.small}>
            {ret.tripPaidBy === "shop"
              ? `The customer says it was wrong or damaged, so your ${kind.word} pays for the trip back.`
              : "The customer pays for the trip back; it comes off their refund."}
          </p>
          {open === "reject" ? (
            <>
              <TextArea label="Why not? The customer is told" value={text} onChange={setText} max={500} />
              <div className={order.actions}>
                <Button variant="danger" loading={busy === "reject"} disabled={text.trim().length < 5} onClick={() => void reject()}>
                  Turn down the return
                </Button>
                <Button variant="ghost" disabled={busy === "reject"} onClick={() => toggle(null)}>
                  Not now
                </Button>
              </div>
            </>
          ) : (
            <div className={order.actions}>
              <Button loading={busy === "approve"} disabled={!!busy} onClick={() => void approve()}>
                Accept the return
              </Button>
              <Button variant="secondary" disabled={!!busy} onClick={() => toggle("reject")}>
                Turn it down
              </Button>
            </div>
          )}
        </div>
      )}
      {ret?.status === "approved" && !ret.receivedAt && can("store.returns") && (
        <div className={order.panel}>
          <strong>Got it back?</strong>
          <p className={order.small}>{`Once it’s back at the ${kind.word}, ${money(ret.amount)} is refunded to the customer.`}</p>
          <div className={order.actions}>
            <Button loading={busy === "received"} onClick={() => void received()}>
              Mark received and refund
            </Button>
          </div>
        </div>
      )}

      {o.address && (
        <div className={order.panel}>
          <span className={order.overline}>Deliver to</span>
          <p className={order.small}>{`${o.address.name} · ${o.address.phone}`}</p>
          <p className={order.small}>{[o.address.line, o.address.landmark, `${o.address.city} ${o.address.pincode}`].filter(Boolean).join(", ")}</p>
        </div>
      )}
      {o.note && (
        <div className={order.news}>
          <strong>Note from the customer</strong>
          <p className={order.small}>{o.note}</p>
        </div>
      )}

      <section className={order.section}>
        {canMark && !marking ? (
          <div className={order.titleRow}>
            <h2 className={order.overline}>Items</h2>
            <Button variant="ghost" disabled={!!busy} onClick={() => toggle("unavailable")}>
              Mark items you don’t have
            </Button>
          </div>
        ) : (
          <h2 className={order.overline}>Items</h2>
        )}
        <OrderLines
          lines={o.lines}
          showSku
          pick={
            marking
              ? { picked, disabled: busy === "unavailable", onPick: (lineId) => setPicked((now) => (now.includes(lineId) ? now.filter((x) => x !== lineId) : [...now, lineId])) }
              : undefined
          }
        />
        {marking && (
          <div className={order.news}>
            <strong>{picked.length ? `Mark ${plural(picked.length, "item")} unavailable?` : "Tick the items you don’t have"}</strong>
            <p className={order.small}>
              {everything
                ? "That’s everything left, so the order is cancelled and the customer gets all of it back."
                : "The customer is refunded for them, less any coupon discount on them, and they’re marked sold out. Delivery and fees stay."}
            </p>
            <TextArea label="Note for the customer (optional)" value={text} onChange={setText} max={300} placeholder="For example: the mangoes weren’t ripe today" />
            <div className={order.actions}>
              <Button variant="danger" loading={busy === "unavailable"} disabled={!picked.length} onClick={() => void unavailable()}>
                {everything ? "Cancel and refund everything" : "Refund and mark sold out"}
              </Button>
              <Button variant="ghost" disabled={busy === "unavailable"} onClick={() => toggle(null)}>
                Not now
              </Button>
            </div>
          </div>
        )}
      </section>

      <OrderPrice
        o={o}
        module={module}
        after={
          <>
            <dl className={order.prices}>
              <div className={order.priceRow}>
                <dt>Ruxstar commission</dt>
                <dd>{`− ${money(o.commission)}`}</dd>
              </div>
              <div className={`${order.priceRow} ${order.total}`}>
                <dt>Your share</dt>
                <dd>{money(o.vendorShare)}</dd>
              </div>
            </dl>
            <span className={order.small}>{`${PAYOUT_LABEL[o.payout]}${o.releaseAt && o.payout === "waiting" ? ` · from ${momentText(o.releaseAt)}` : ""}`}</span>
          </>
        }
      />

      {store?.owner && <InvoiceLinks refs={o.invoices} audience="vendor" />}

      {o.canCancel &&
        can("store.cancel") &&
        (open === "cancel" ? (
          <div className={order.news}>
            <strong>Cancel this order?</strong>
            <p className={order.small}>{`The customer gets ${money(o.price.total)} back and the stock goes back on sale.`}</p>
            <TextArea label="Why? The customer is told" value={text} onChange={setText} max={300} placeholder="For example: out of stock, can’t deliver there" />
            <div className={order.actions}>
              <Button variant="danger" loading={busy === "cancel"} disabled={text.trim().length < 5} onClick={() => void cancel()}>
                Cancel and refund
              </Button>
              <Button variant="ghost" disabled={busy === "cancel"} onClick={() => toggle(null)}>
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" onClick={() => toggle("cancel")}>
            Cancel order
          </Button>
        ))}
    </div>
  );
}

/**
 * One order at a local shop or grocery store for its owner and team: accept, pack, send or hand over, returns and
 * cancelling. A grocery store can also mark items it doesn't have before packing, which refunds them.
 */
export function DeskOrderScreen({ id, module = "shop" }: { id: string; module?: StoreModule }) {
  const { data, error, reload, setData } = useLoad(() => STORE_API[module].deskOrder(id), `${module}:${id}`);
  const riding = !!data?.delivery && (data.delivery.status === "offered" || data.delivery.status === "accepted" || data.delivery.status === "picked_up");

  useEffect(() => {
    if (!riding) return;
    const timer = setInterval(() => document.visibilityState === "visible" && reload(), POLL_MS);
    return () => clearInterval(timer);
  }, [riding, reload]);

  if (data) return <OrderView o={data} module={module} onChanged={setData} />;
  if (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
      return (
        <Empty title="Order not found">
          <p>{error.status === 403 ? error.message : `It may be at a ${STORE_KIND[module].word} you don’t run.`}</p>
          <ButtonLink href={STORE_KIND[module].desk} variant="secondary">
            {module === "grocery" ? "Stores" : "Shops"}
          </ButtonLink>
        </Empty>
      );
    }
    return <Failed error={error} onRetry={reload} />;
  }
  return <Loading rows={5} />;
}
