"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { useStaysDesk } from "@/components/stays/desk";
import { Button, Segmented, Skeleton, Tag, useToast } from "@/components/ui";
import { Back, Failed, Loading, TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { deskComplaints, resolveComplaint, type Complaint, type ComplaintStatus } from "@/lib/api/stays";
import { COMPLAINT_TEXT, TOPIC_LABEL } from "@/lib/complaints";
import { momentText } from "@/lib/stays";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";

const STATUSES = [
  { value: "open", label: "To answer" },
  { value: "resolved", label: "Answered" },
] as const;

function ComplaintCard({ item, onAnswered }: { item: Complaint; onAnswered: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());

  const send = async () => {
    setBusy(true);
    try {
      await resolveComplaint(item.id, reply.trim(), key.current);
      toast("Answered. The tenant has been told.", "success");
      onAnswered();
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={order.panel}>
      <span>
        <strong>{TOPIC_LABEL[item.topic]}</strong> {item.status === "resolved" && <Tag tone="success">Answered</Tag>}
      </span>
      <span>{item.text}</span>
      <span className={order.small}>
        <Link href={`/beds/reservations/${item.reservationId}`}>{item.tenant.name}</Link>
        {` · ${item.room} · ${momentText(item.at)}`}
      </span>
      {item.reply && <span className={order.small}>{`Your answer: ${item.reply}`}</span>}
      {item.status === "open" &&
        (open ? (
          <>
            <TextArea
              label="What you did about it"
              value={reply}
              onChange={(v) => {
                key.current = newIdempotencyKey();
                setReply(v);
              }}
              max={COMPLAINT_TEXT.max}
              placeholder="Like “The pump is fixed, water is back”"
            />
            <div className={order.actions}>
              <Button loading={busy} disabled={reply.trim().length < COMPLAINT_TEXT.min} onClick={() => void send()}>
                Send answer
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <div className={order.actions}>
            <Button variant="secondary" onClick={() => setOpen(true)}>
              Answer
            </Button>
          </div>
        ))}
    </li>
  );
}

function List({ id, status }: { id: string; status: ComplaintStatus }) {
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => deskComplaints(id, status, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
  if (loading) return <Loading rows={3} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) {
    return (
      <Empty title={status === "open" ? "Nothing to answer" : "Nothing answered yet"}>
        <p>Problems tenants report while they live here show up here.</p>
      </Empty>
    );
  }
  return (
    <>
      <ul className={order.rows}>
        {items.map((c) => (
          <ComplaintCard key={c.id} item={c} onAnswered={() => setItems((all) => all.filter((x) => x.id !== c.id))} />
        ))}
      </ul>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={84} radius={16} />}
    </>
  );
}

/** Problems tenants reported while living at a property, for the owner and the team who see reservations. */
export function DeskComplaintsScreen({ id }: { id: string }) {
  const { property } = useStaysDesk(id);
  const [status, setStatus] = useState<ComplaintStatus>("open");
  return (
    <div className={order.page}>
      <Back href={`/beds/${id}`}>Bed map</Back>
      <h1 className={order.title}>{property ? `Tenant problems · ${property.name}` : "Tenant problems"}</h1>
      <Segmented label="Show" options={STATUSES} value={status} onChange={setStatus} />
      <List key={status} id={id} status={status} />
    </div>
  );
}
