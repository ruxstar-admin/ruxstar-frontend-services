"use client";

import { useState } from "react";
import { Button, Icon, Input, Segmented, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Back, TextArea } from "@/components/vendor/parts";
import { useHallsDesk } from "@/components/halls/desk";
import { ClockPick } from "@/components/halls/parts";
import { useActionKey } from "@/components/turf/desk";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { acceptVisit, declineVisit, deskVisits, type AcceptVisitInput, type Visit, type VisitsView } from "@/lib/api/halls";
import { addDays, dayShort, deskHref, istToday, rangeText, VISIT_STATUS } from "@/lib/halls";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";
import events from "@/components/events/events.module.css";
import vendor from "@/components/vendor/vendor.module.css";

const VIEWS = [
  { value: "open", label: "Open" },
  { value: "all", label: "All" },
] as const;

const VISIT_AHEAD_DAYS = 90;

/** When the visit's window closes, in India; midnight is the end of that day. */
const endOf = (v: Pick<Visit, "date" | "to">) => Date.parse(`${v.date}T${v.to === "24:00" ? "23:59" : v.to}:00+05:30`);

function AcceptForm({ visit, onDone, onClose }: { visit: Visit; onDone: (next: Visit) => void; onClose: () => void }) {
  const [today] = useState(() => istToday());
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState(visit.date);
  const [from, setFrom] = useState(visit.from);
  const [to, setTo] = useState(visit.to);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const problem = !moving
    ? null
    : !date || date < today || date > addDays(today, VISIT_AHEAD_DAYS)
      ? `Pick a day from today up to ${VISIT_AHEAD_DAYS} days ahead.`
      : to <= from
        ? "End the time window after it starts."
        : null;

  const accept = async () => {
    if (problem) {
      setFailure(problem);
      return;
    }
    const body: AcceptVisitInput = { ...(moving ? { date, from, to } : {}), ...(note.trim() ? { note: note.trim() } : {}) };
    setBusy(true);
    setFailure(null);
    try {
      const next = await acceptVisit(visit.id, body, key.keyFor(JSON.stringify(body)));
      key.settle();
      onDone(next);
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={order.news}>
      <strong>{moving ? "Suggest another time" : `Accept ${dayShort(visit.date)}, ${rangeText(visit.from, visit.to)}?`}</strong>
      {moving ? (
        <>
          <Input label="Day" type="date" min={today} max={addDays(today, VISIT_AHEAD_DAYS)} value={date} onChange={(e) => setDate(e.target.value)} />
          <div className={vendor.pair} data-even>
            <ClockPick label="From" value={from} onChange={setFrom} />
            <ClockPick label="Until" value={to} onChange={setTo} end />
          </div>
        </>
      ) : (
        <button type="button" className={events.textLink} onClick={() => setMoving(true)}>
          Suggest another time instead
        </button>
      )}
      <TextArea label="Note for the customer (optional)" value={note} onChange={setNote} max={300} placeholder="Like “Ask for Ravi at the gate”" />
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <div className={order.actions}>
        <Button loading={busy} onClick={() => void accept()}>
          {moving ? "Accept at this time" : "Accept"}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Not now
        </Button>
      </div>
    </div>
  );
}

function DeclineForm({ visit, onDone, onClose }: { visit: Visit; onDone: (next: Visit) => void; onClose: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  const accepted = visit.status === "accepted";

  const decline = async () => {
    const why = note.trim();
    setBusy(true);
    setFailure(null);
    try {
      const next = await declineVisit(visit.id, why, key.keyFor(why));
      key.settle();
      onDone(next);
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={order.news}>
      <strong>{accepted ? "Call off this visit?" : "Decline this visit?"}</strong>
      <TextArea label="Tell the customer why" value={note} onChange={setNote} max={300} placeholder="Like “The hall has a wedding that day. Any weekday morning works.”" />
      {failure && (
        <p className={order.error} role="alert">
          {failure}
        </p>
      )}
      <div className={order.actions}>
        <Button variant="danger" loading={busy} disabled={note.trim().length < 5} onClick={() => void decline()}>
          {accepted ? "Call it off" : "Decline"}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Keep it
        </Button>
      </div>
    </div>
  );
}

function VisitCard({ visit, onChanged }: { visit: Visit; onChanged: (next: Visit) => void }) {
  const [open, setOpen] = useState<"accept" | "decline" | null>(null);
  const [now] = useState(() => Date.now());
  const live = endOf(visit) > now;
  const status = visit.status === "requested" ? { label: "New request", tone: "warning" as const } : VISIT_STATUS[visit.status];
  const moved = visit.asked.date !== visit.date || visit.asked.from !== visit.from || visit.asked.to !== visit.to;
  const done = (next: Visit) => {
    setOpen(null);
    onChanged(next);
  };
  return (
    <section className={order.section}>
      <div className={order.titleRow}>
        <div>
          <h2 className={order.rowTitle}>{visit.customer.name}</h2>
          <p className={order.small}>{`${dayShort(visit.date)}, ${rangeText(visit.from, visit.to)}`}</p>
          {moved && <p className={order.faint}>{`Asked for ${dayShort(visit.asked.date)}, ${rangeText(visit.asked.from, visit.asked.to)}`}</p>}
        </div>
        <Tag tone={status.tone}>{live || visit.status !== "accepted" ? status.label : "Done"}</Tag>
      </div>
      {visit.message && <p className={order.small}>{visit.message}</p>}
      {visit.note && <p className={order.faint}>{`Your note: ${visit.note}`}</p>}
      {visit.customer.phone && (visit.status === "requested" || visit.status === "accepted") && (
        <a className={order.small} href={`tel:${visit.customer.phone}`}>
          <Icon name="phone" size={14} /> {visit.customer.phone}
        </a>
      )}
      {live && open === "accept" && <AcceptForm visit={visit} onDone={done} onClose={() => setOpen(null)} />}
      {live && open === "decline" && <DeclineForm visit={visit} onDone={done} onClose={() => setOpen(null)} />}
      {live && !open && (visit.status === "requested" || visit.status === "accepted") && (
        <div className={order.actions}>
          {visit.status === "requested" && (
            <Button variant="secondary" icon={<Icon name="check" size={16} />} onClick={() => setOpen("accept")}>
              Accept
            </Button>
          )}
          <button type="button" className={events.textLink} data-danger onClick={() => setOpen("decline")}>
            {visit.status === "accepted" ? "Call off the visit" : "Decline"}
          </button>
        </div>
      )}
    </section>
  );
}

function Visits({ venueId, view }: { venueId: string; view: VisitsView }) {
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => deskVisits(venueId, view, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
  if (loading) {
    return (
      <div className={order.rows} aria-busy>
        <Skeleton height={120} radius={16} />
        <Skeleton height={120} radius={16} />
      </div>
    );
  }
  if (error && items.length === 0) {
    if (error instanceof ApiError && error.status === 403) {
      return (
        <Empty title="You can’t see site visits here">
          <p>Ask the owner to allow you to handle site visits.</p>
        </Empty>
      );
    }
    return (
      <div className={social.failed} role="alert">
        <p>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <Empty title={view === "open" ? "No visits to answer" : "No site visits yet"}>
        <p>Customers can ask to see the venue from its page. Their requests show up here, and you get a notification.</p>
      </Empty>
    );
  }
  return (
    <>
      <div className={order.rows}>
        {items.map((v) => (
          <VisitCard key={v.id} visit={v} onChanged={(next) => setItems((all) => all.map((x) => (x.id === next.id ? next : x)))} />
        ))}
      </div>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={120} radius={16} />}
    </>
  );
}

/** Customers asking to see a venue: accept as asked or at another time, decline with a reason, or call off an accepted one. */
export function HallDeskVisitsScreen({ id }: { id: string }) {
  const { venue } = useHallsDesk(id);
  const [view, setView] = useState<VisitsView>("open");
  return (
    <div className={order.page}>
      <Back href={deskHref(id)}>Calendar</Back>
      <h1 className={order.title}>{venue ? `Site visits · ${venue.name}` : "Site visits"}</h1>
      <Segmented label="Which visits" options={VIEWS} value={view} onChange={setView} />
      <Visits key={view} venueId={id} view={view} />
    </div>
  );
}
