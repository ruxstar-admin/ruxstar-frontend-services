"use client";

import { useRef, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { newIdempotencyKey } from "@/lib/api/client";
import { answerDesign, type DesignCheck, type Order } from "@/lib/api/orders";
import { shrinkPhoto } from "@/lib/photo";
import { exact } from "@/lib/time";
import styles from "./order.module.css";
import shop from "./shop.module.css";

/** The rule, said before payment and again beside the picture. Same words as the app. */
export const DESIGN_RULE =
  "The shop sends a picture to your notifications. You approve it or ask for changes. If you don't reply, we remind you for 3 days. After 24 more hours the order is cancelled and you don't get a refund.";

export function DesignChoice({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  return (
    <>
      <span className={styles.label}>See the design first?</span>
      <div className={shop.chips} role="group" aria-label="See the design first?">
        <button type="button" className={shop.chip} aria-pressed={!value} onClick={() => onChange(false)}>
          Print without asking
        </button>
        <button type="button" className={shop.chip} aria-pressed={value} onClick={() => onChange(true)}>
          Show me the design before printing
        </button>
      </div>
      {value && (
        <div className={styles.news}>
          <strong>Please reply when the picture comes</strong>
          <p className={styles.small}>{DESIGN_RULE}</p>
        </div>
      )}
    </>
  );
}

/** The picture to approve, on the order and in its notification. */
export function DesignAnswer({ orderId, picture, answerBy, onAnswered }: { orderId: string; picture: { id: string; url: string }; answerBy: string; onAnswered: (order: Order) => void }) {
  const [step, setStep] = useState<"approve" | "changes" | null>(null);
  const [changes, setChanges] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  const send = async (answer: "approve" | "changes") => {
    setSending(true);
    setError(null);
    try {
      onAnswered(await answerDesign(orderId, { answer, pictureId: picture.id, ...(answer === "changes" ? { changes: changes.trim() } : {}) }, key.current));
    } catch (err) {
      key.current = newIdempotencyKey();
      setError(formError(err).message);
    } finally {
      setSending(false);
    }
  };
  return (
    <div className={styles.news}>
      <a href={picture.url} target="_blank" rel="noreferrer">
        <img src={picture.url} alt="Your design from the shop" className={styles.design} />
      </a>
      <p className={styles.small}>{`Reply by ${exact(answerBy)}. After that the order is cancelled and you don't get a refund.`}</p>
      {step === "changes" ? (
        <>
          <label className={styles.label} htmlFor={`changes-${picture.id}`}>
            What should change?
          </label>
          <textarea id={`changes-${picture.id}`} className={styles.textarea} value={changes} maxLength={500} onChange={(e) => setChanges(e.target.value)} placeholder="For example: make the logo bigger" />
          <div className={styles.actions}>
            <Button loading={sending} disabled={changes.trim().length < 3} onClick={() => void send("changes")}>
              Send to the shop
            </Button>
            <Button variant="ghost" disabled={sending} onClick={() => setStep(null)}>
              Back
            </Button>
          </div>
        </>
      ) : step === "approve" ? (
        <>
          <strong>Print it like this?</strong>
          <p className={styles.small}>The design can&apos;t be changed after this.</p>
          <div className={styles.actions}>
            <Button loading={sending} onClick={() => void send("approve")}>
              Yes, print it
            </Button>
            <Button variant="ghost" disabled={sending} onClick={() => setStep(null)}>
              Back
            </Button>
          </div>
        </>
      ) : (
        <div className={styles.actions}>
          <Button onClick={() => setStep("approve")}>Approve and print</Button>
          <Button variant="secondary" onClick={() => setStep("changes")}>
            Ask for changes
          </Button>
        </div>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const CUSTOMER_LINE: Record<DesignCheck["state"], string> = {
  wanted: "The shop will send you a picture to approve before printing.",
  sent: "",
  changes: "You asked for changes. The shop will send a new picture.",
  approved: "You approved this design.",
  expired: "You didn't reply about this design.",
};
const SHOP_LINE: Record<DesignCheck["state"], string> = {
  wanted: "The customer wants to see the design before you print. Send a picture of it.",
  sent: "Waiting for the customer to reply. You can print once they approve.",
  changes: "The customer asked for changes. Send a new picture.",
  approved: "The customer approved this design. You can print it.",
  expired: "The customer never replied, so the order was cancelled.",
};

export function CustomerDesign({ order, onChanged }: { order: Order; onChanged: (order: Order) => void }) {
  const check = order.designCheck;
  if (!check || order.status === "awaiting_payment" || order.status === "rejected" || order.status === "refunded") return null;
  return (
    <section className={styles.section}>
      <h2 className={styles.overline}>Your design</h2>
      {check.state === "sent" && order.status === "accepted" && check.picture && check.answerBy ? (
        <DesignAnswer key={check.picture.id} orderId={order.id} picture={check.picture} answerBy={check.answerBy} onAnswered={onChanged} />
      ) : (
        <div className={styles.panel}>
          <p className={styles.small}>{CUSTOMER_LINE[check.state]}</p>
          {check.state === "changes" && check.changes && <p>{`"${check.changes}"`}</p>}
          {check.picture && check.state !== "changes" && <img src={check.picture.url} alt="Your design" className={styles.design} />}
        </div>
      )}
    </section>
  );
}

const SIDE = 1600;
export function ShopDesign<T extends Pick<Order, "id" | "status" | "designCheck">>({
  order,
  send,
  canSend,
  onChanged,
}: {
  order: T;
  send: (id: string, photo: Blob, key: string) => Promise<T>;
  canSend: boolean;
  onChanged: (order: T) => void;
}) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  const check = order.designCheck;
  if (!check || order.status === "rejected" || order.status === "refunded") return null;
  const open = canSend && order.status === "accepted" && check.state !== "approved" && check.state !== "expired";
  const add = async (file: File) => {
    setSending(true);
    setError(null);
    try {
      onChanged(await send(order.id, await shrinkPhoto(file, SIDE), key.current));
    } catch (err) {
      setError(formError(err).message);
    } finally {
      key.current = newIdempotencyKey();
      setSending(false);
    }
  };
  return (
    <section className={styles.section}>
      <h2 className={styles.overline}>Design check</h2>
      <div className={styles.panel}>
        <p className={styles.small}>{order.status === "placed" ? "The customer wants to see the design before you print. Accept the order, then send a picture of it." : SHOP_LINE[check.state]}</p>
        {check.changes && check.state !== "approved" && <p>{`They asked: "${check.changes}"`}</p>}
        {check.state === "sent" && check.answerBy && <p className={styles.faint}>{`They have until ${exact(check.answerBy)}. After that the order is cancelled, with no payout.`}</p>}
        {check.picture && <img src={check.picture.url} alt="The design you sent" className={styles.design} />}
        {open && (
          <label className={styles.drop} data-busy={sending || undefined}>
            <Icon name="camera" size={20} />
            <span className={styles.fileText}>
              <span className={styles.fileName}>{sending ? "Sending…" : check.round ? "Send a new picture" : "Send a picture of the design"}</span>
              <span className={styles.faint}>JPG, PNG or WebP</span>
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={sending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void add(file);
              }}
            />
          </label>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
