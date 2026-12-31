"use client";

import { useRef, useState } from "react";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Icon, Segmented, Tag } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { raiseComplaint, stayComplaints, type ComplaintTopic, type StayReservation } from "@/lib/api/stays";
import { COMPLAINT_TEXT, TOPIC_LABEL, TOPICS } from "@/lib/complaints";
import { momentText } from "@/lib/stays";
import order from "@/components/shop/order.module.css";

/** Problems while living there, like no water. The property reads and answers; it doesn't hold the owner's money. */
export function ReportProblem({ stay }: { stay: StayReservation }) {
  const onSignedOut = useOnSignedOut();
  const { data, error, reload } = useLoad(() => stayComplaints(stay.id), stay.id);
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<ComplaintTopic | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  const canReport = stay.status === "moved_in";
  if (!canReport && !data?.length) return null;

  const send = async () => {
    if (!topic) return;
    setBusy(true);
    setFailure(null);
    try {
      await raiseComplaint(stay.id, { topic, text: text.trim() }, key.current);
      key.current = newIdempotencyKey();
      setOpen(false);
      setTopic(null);
      setText("");
      reload();
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    key.current = newIdempotencyKey();
    set(v);
  };

  return (
    <div className={order.panel}>
      <strong>Problems at the property</strong>
      <span className={order.small}>Tell the property about water, food, repairs and so on. They answer here, and the Ruxstar team can see it too.</span>
      {error != null && !data && (
        <p className={order.error} role="alert">
          {formError(error).message}
        </p>
      )}
      {data?.map((c) => (
        <div key={c.id} className={order.news}>
          <span>
            <strong>{TOPIC_LABEL[c.topic]}</strong> <Tag tone={c.status === "open" ? "warning" : "success"}>{c.status === "open" ? "Waiting" : "Answered"}</Tag>
          </span>
          <span className={order.small}>{`“${c.text}” · ${momentText(c.at)}`}</span>
          {c.reply && <span className={order.small}>{`Property: ${c.reply}`}</span>}
        </div>
      ))}
      {canReport &&
        (open ? (
          <>
            <Segmented label="What is it about?" options={TOPICS} value={topic} onChange={change(setTopic)} />
            <TextArea label="What’s wrong" value={text} onChange={change(setText)} max={COMPLAINT_TEXT.max} placeholder="Like “No water since this morning”" />
            {failure && (
              <p className={order.error} role="alert">
                {failure}
              </p>
            )}
            <div className={order.actions}>
              <Button loading={busy} disabled={!topic || text.trim().length < COMPLAINT_TEXT.min} onClick={() => void send()}>
                Send to the property
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
                Not now
              </Button>
            </div>
          </>
        ) : (
          <Button variant="secondary" icon={<Icon name="flag" size={16} />} onClick={() => setOpen(true)}>
            Report a problem
          </Button>
        ))}
    </div>
  );
}
