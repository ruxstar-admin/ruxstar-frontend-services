"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Input, Segmented } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { GateCamera } from "@/components/events/GateCamera";
import { formError } from "@/lib/api/account";
import {
  checkInTicket,
  checkOutTicket,
  getDeskEvent,
  lookupTickets,
  scanOut,
  scanTicket,
  setDuty,
  type DeskCounts,
  type DeskEvent,
  type ExitResult,
  type LookupTicket,
  type ScanResult,
} from "@/lib/api/events";
import { accessLine, dayLabel, entryOutcome, EXIT_OUTCOME, lookupKind, timeText } from "@/lib/events";
import order from "@/components/shop/order.module.css";
import shop from "@/components/shop/shop.module.css";
import styles from "@/components/events/events.module.css";

/** How often the live count refreshes. */
const POLL_MS = 10_000;
/** The same QR held in front of the camera is read many times a second; it counts once in this window. */
const REPEAT_MS = 4000;
/** The result stays up this long, then the gate goes back to "ready". */
const PANEL_MS = 8000;

interface Panel {
  tone: "success" | "warning" | "danger";
  title: string;
  message: string;
  who: string | null;
}

const whoOf = (t: ScanResult["ticket"]) => (t ? [t.name, t.team, t.tier, t.code].filter(Boolean).join(" · ") : null);
/** One scan's answer, whichever way they were going. */
type Answer = { way: "in"; res: ScanResult } | { way: "out"; res: ExitResult };
type Way = Answer["way"];
const fromAnswer = ({ way, res }: Answer): Panel => ({ ...(way === "in" ? entryOutcome(res) : EXIT_OUTCOME[res.result]), message: res.message, who: whoOf(res.ticket) });
const gateKey = (eventId: string) => `ruxstar:gate:${eventId}`;

function Lookup({
  event,
  way,
  gateId,
  onResult,
  onClose,
}: {
  event: DeskEvent;
  way: Way | null;
  gateId: string | null;
  onResult: (answer: Answer) => void;
  onClose: () => void;
}) {
  const eventId = event.id;
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<LookupTicket[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [checkingIn, setCheckingIn] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const search = async () => {
    const kind = lookupKind(query);
    setError(null);
    if (!kind) {
      setError("Type the six letters on the ticket, or a 10-digit mobile number.");
      return;
    }
    setSearching(true);
    try {
      setFound(await lookupTickets(eventId, "code" in kind ? kind.code : kind.phone));
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setSearching(false);
    }
  };

  const mayPass = (t: LookupTicket) =>
    t.status === "valid" && way !== null && (way === "out" ? t.inside : !t.inToday || (event.gate.exits && event.gate.reentry && !t.inside));

  const pass = async (ticket: LookupTicket) => {
    setCheckingIn(ticket.id);
    setError(null);
    try {
      onResult(
        way === "out"
          ? { way: "out", res: await checkOutTicket(eventId, ticket.id, gateId) }
          : { way: "in", res: await checkInTicket(eventId, ticket.id, gateId) },
      );
    } catch (err) {
      setError(formError(err).message);
      setCheckingIn(null);
    }
  };

  return (
    <section className={order.news} aria-label="Find a ticket">
      <strong>Find a ticket</strong>
      <form
        className={styles.lookup}
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <Input
          label="Code or mobile"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ABC123 or 98xxxxxxxx"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          hint={error ? undefined : "The six letters under the QR code, or the ticket holder’s mobile."}
          error={error ?? undefined}
        />
        <Button type="submit" loading={searching}>
          Find
        </Button>
      </form>
      {found && !found.length && <p className={order.small}>No ticket for this event matches.</p>}
      {found && found.length > 0 && (
        <ul className={styles.tiers}>
          {found.map((t) => (
            <li key={t.id} className={styles.tierRow}>
              <span className={styles.tierText}>
                <span className={styles.tierName}>{t.name}</span>
                <span className={order.small}>{[t.team, t.tier, t.code, t.phone].filter(Boolean).join(" · ")}</span>
                {t.status !== "valid" ? (
                  <span className={order.error}>Cancelled</span>
                ) : t.inToday ? (
                  <span className={styles.seats} data-low>
                    {event.gate.exits && !t.inside ? `Came in at ${timeText(t.inToday)}, outside now` : `Inside since ${timeText(t.inToday)}`}
                  </span>
                ) : null}
              </span>
              {mayPass(t) && (
                <Button loading={checkingIn === t.id} disabled={!!checkingIn && checkingIn !== t.id} onClick={() => void pass(t)}>
                  {way === "out" ? "Let out" : "Let in"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
    </section>
  );
}

/** For people added to one event: when they may work, and a button to start and end their shift. */
function Shift({ event, onChanged }: { event: DeskEvent; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = event.mine;
  if (!mine) return null;
  const on = !!mine.dutySince;
  const gate = event.gate.gates.find((g) => g.id === mine.gateId)?.name;
  const times = accessLine(mine.from, mine.until);

  const flip = async () => {
    setBusy(true);
    setError(null);
    try {
      await setDuty(event.id, !on);
      onChanged();
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={order.news} aria-label="Your shift">
      <div className={styles.duty}>
        <span className={styles.tierText}>
          <strong>{on ? `On duty since ${timeText(mine.dutySince!)}` : "You’re off duty"}</strong>
          <span className={order.small}>{[gate ? `Only ${gate}` : null, times].filter(Boolean).join(" · ") || "Tell the organiser when you start and finish."}</span>
        </span>
        <Button variant={on ? "secondary" : undefined} loading={busy} onClick={() => void flip()}>
          {on ? "End shift" : "Start shift"}
        </Button>
      </div>
      {error && (
        <p className={order.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

/**
 * The gate on the web: scan with the camera where the browser can read QR codes, or type a code or phone and let them
 * in. Green, amber or red, the same as the app. The count refreshes every 10 seconds. No offline mode here: the app has it.
 */
export function GateScreen({ id }: { id: string }) {
  const onSignedOut = useOnSignedOut();
  const [event, setEvent] = useState<DeskEvent | null>(null);
  const [counts, setCounts] = useState<DeskCounts | null>(null);
  const [fatal, setFatal] = useState<unknown>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [checking, setChecking] = useState(false);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [picked, setPicked] = useState<Way>("in");
  const [gateId, setGateId] = useState<string | null>(() => (typeof window === "undefined" ? null : localStorage.getItem(gateKey(id))));
  const panelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef({ data: "", at: 0 });
  const busy = useRef(false);

  const refresh = useCallback(
    () =>
      getDeskEvent(id).then(
        (next) => {
          setEvent(next);
          setCounts(next.counts);
          setFatal(null);
        },
        (err: unknown) => {
          if (onSignedOut(err)) return;
          setEvent((current) => {
            if (!current) setFatal(err);
            return current;
          });
        },
      ),
    [id, onSignedOut],
  );

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => document.visibilityState === "visible" && void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  useEffect(
    () => () => {
      if (panelTimer.current) clearTimeout(panelTimer.current);
    },
    [],
  );

  const show = useCallback((next: Panel) => {
    setPanel(next);
    if (panelTimer.current) clearTimeout(panelTimer.current);
    panelTimer.current = setTimeout(() => setPanel(null), PANEL_MS);
  }, []);

  const take = useCallback(
    (answer: Answer) => {
      setCounts(answer.res.counts);
      show(fromAnswer(answer));
    },
    [show],
  );

  const ways: Way[] = event ? [...(event.can.includes("scan.entry") ? (["in"] as const) : []), ...(event.can.includes("scan.exit") && event.gate.exits ? (["out"] as const) : [])] : [];
  const way = ways.includes(picked) ? picked : (ways[0] ?? null);
  // Someone assigned to one gate always scans there; a gate that was deleted is forgotten.
  const gates = event?.gate.gates ?? [];
  const at = event?.mine?.gateId ?? (gates.some((g) => g.id === gateId) ? gateId : null);

  const onRead = useCallback(
    (data: string) => {
      const now = Date.now();
      if (!way || busy.current || (data === last.current.data && now - last.current.at < REPEAT_MS)) return;
      last.current = { data, at: now };
      busy.current = true;
      setChecking(true);
      (way === "out" ? scanOut(id, data, at).then((res): Answer => ({ way: "out", res })) : scanTicket(id, data, at).then((res): Answer => ({ way: "in", res })))
        .then(take, (err: unknown) => show({ tone: "danger", title: "Couldn’t check", message: formError(err).message, who: null }))
        .finally(() => {
          busy.current = false;
          setChecking(false);
        });
    },
    [id, take, show, way, at],
  );

  if (!event) {
    if (fatal) {
      return (
        <Empty title="Can’t open this gate">
          <p>{formError(fatal).message}</p>
          <div className={order.actions}>
            <Button variant="secondary" icon={<Icon name="refresh" size={16} />} onClick={() => void refresh()}>
              Try again
            </Button>
            <ButtonLink href="/gate" variant="ghost">
              All gates
            </ButtonLink>
          </div>
        </Empty>
      );
    }
    return (
      <div className={order.page} aria-busy>
        <div className={styles.count} />
      </div>
    );
  }

  return (
    <div className={order.page}>
      <div>
        <ButtonLink href="/gate" variant="ghost" icon={<Icon name="arrow-left" size={16} />}>
          All gates
        </ButtonLink>
      </div>
      <h1 className={order.title}>{event.title}</h1>

      <Shift event={event} onChanged={() => void refresh()} />

      <div className={styles.count} aria-live="polite">
        <span className={styles.countBig}>{`${counts?.inToday ?? 0} in`}</span>
        <span className={order.small}>{`of ${counts?.tickets ?? 0} tickets${event.today ? " today" : ""}`}</span>
      </div>
      {way && gates.length > 0 && !event.mine?.gateId && (
        <div>
          <label className={order.small} htmlFor="gate-pick">
            You’re at
          </label>{" "}
          <select
            id="gate-pick"
            className={shop.filterControl}
            value={at ?? ""}
            onChange={(e) => {
              const next = e.target.value || null;
              setGateId(next);
              if (next) localStorage.setItem(gateKey(id), next);
              else localStorage.removeItem(gateKey(id));
            }}
          >
            <option value="">Pick your gate</option>
            {gates.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {ways.length > 1 && (
        <Segmented
          label="Which way are they going"
          options={[
            { value: "in", label: "Going in" },
            { value: "out", label: "Going out" },
          ]}
          value={way}
          onChange={setPicked}
        />
      )}
      {way && !event.today && <p className={styles.seats} data-low>{`Check-ins open on ${event.days.map(dayLabel).join(", ")}. Scans today show red.`}</p>}

      {panel ? (
        <div className={styles.outcome} data-tone={panel.tone} role="alert">
          <span className={styles.outcomeTitle}>{panel.title}</span>
          {panel.who && <strong>{panel.who}</strong>}
          <span>{panel.message}</span>
          <div>
            <Button variant="secondary" onClick={() => setPanel(null)}>
              Next ticket
            </Button>
          </div>
        </div>
      ) : (
        checking && <p className={order.small}>Checking…</p>
      )}

      {way && <GateCamera onRead={onRead} paused={!!panel || lookupOpen} />}

      {lookupOpen ? (
        <Lookup
          event={event}
          way={way}
          gateId={at}
          onClose={() => setLookupOpen(false)}
          onResult={(answer) => {
            setLookupOpen(false);
            take(answer);
          }}
        />
      ) : (
        <div className={order.actions}>
          {(way || event.canSeeGuests) && (
            <Button variant="secondary" icon={<Icon name="search" size={16} />} onClick={() => setLookupOpen(true)}>
              Type code or phone
            </Button>
          )}
          {event.canSeeGuests && (
            <ButtonLink href={`/gate/${id}/guests`} variant="secondary" icon={<Icon name="users" size={16} />}>
              Guest list
            </ButtonLink>
          )}
          {event.can.includes("counts") && (
            <ButtonLink href={`/gate/${id}/live`} variant="secondary">
              Live gates
            </ButtonLink>
          )}
          {(event.can.includes("sales") || event.can.includes("refunds")) && (
            <ButtonLink href={`/gate/${id}/sales`} variant="secondary">
              {event.can.includes("sales") ? "Sales" : "Refunds"}
            </ButtonLink>
          )}
          {event.can.includes("staff") && (
            <ButtonLink href={`/gate/${id}/staff`} variant="secondary">
              Staff
            </ButtonLink>
          )}
        </div>
      )}
    </div>
  );
}
