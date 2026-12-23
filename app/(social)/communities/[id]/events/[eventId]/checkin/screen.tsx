"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Input } from "@/components/ui";
import { GateCamera } from "@/components/events/GateCamera";
import { Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { checkInCommunityTicket, getCommunityEvent } from "@/lib/api/community-events";
import type { DeskCounts, ScanResult } from "@/lib/api/events";
import { OUTCOME } from "@/lib/events";
import order from "@/components/shop/order.module.css";
import styles from "@/components/events/events.module.css";

/** The same QR held in front of the camera is read many times a second; it counts once in this window. */
const REPEAT_MS = 4000;
/** The result stays up this long, then it goes back to "ready". */
const PANEL_MS = 8000;
const CODE = /^[A-Z0-9]{6}$/;

interface Panel {
  tone: "success" | "warning" | "danger";
  title: string;
  message: string;
  who: string | null;
}

const whoOf = (t: ScanResult["ticket"]) => (t ? [t.name, t.team, t.tier, t.code].filter(Boolean).join(" · ") : null);

/** Letting people in at a community's event: scan their QR code, or type the six letters under it. Green, amber or red. */
export function CommunityCheckInScreen({ communityId, eventId }: { communityId: string; eventId: string }) {
  const { data: event, error, reload } = useLoad(() => getCommunityEvent(communityId, eventId), eventId);
  const [counts, setCounts] = useState<DeskCounts | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [checking, setChecking] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef({ data: "", at: 0 });
  const busy = useRef(false);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const show = useCallback((next: Panel) => {
    setPanel(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setPanel(null), PANEL_MS);
  }, []);

  const send = useCallback(
    (ticket: { qr: string } | { code: string }) => {
      busy.current = true;
      setChecking(true);
      return checkInCommunityTicket(communityId, eventId, ticket)
        .then(
          (res) => {
            setCounts(res.counts);
            show({ ...OUTCOME[res.result], message: res.message, who: whoOf(res.ticket) });
            return true;
          },
          (err: unknown) => {
            show({ tone: "danger", title: "Couldn’t check", message: formError(err).message, who: null });
            return false;
          },
        )
        .finally(() => {
          busy.current = false;
          setChecking(false);
        });
    },
    [communityId, eventId, show],
  );

  const onRead = useCallback(
    (data: string) => {
      const now = Date.now();
      if (busy.current || (data === last.current.data && now - last.current.at < REPEAT_MS)) return;
      last.current = { data, at: now };
      void send({ qr: data });
    },
    [send],
  );

  const typed = async () => {
    const value = code.trim().toUpperCase();
    if (!CODE.test(value)) {
      setCodeError("The six letters and numbers under the QR code.");
      return;
    }
    setCodeError(null);
    if (await send({ code: value })) setCode("");
  };

  if (!event) return error ? <Failed error={error} onRetry={reload} /> : <Loading rows={3} />;

  return (
    <div className={order.page}>
      <div>
        <ButtonLink href={`/communities/${communityId}/events/${eventId}`} variant="ghost" icon={<Icon name="arrow-left" size={16} />}>
          Event
        </ButtonLink>
      </div>
      <h1 className={order.title}>{event.title}</h1>

      <div className={styles.count} aria-live="polite">
        <span className={styles.countBig}>{counts ? `${counts.inToday} in` : "Ready"}</span>
        <span className={order.small}>{counts ? `of ${counts.tickets} tickets today` : `${event.counts.tickets} tickets sold`}</span>
      </div>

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

      <GateCamera onRead={onRead} paused={!!panel} />

      <form
        className={styles.lookup}
        onSubmit={(e) => {
          e.preventDefault();
          void typed();
        }}
      >
        <Input
          label="Ticket code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="ABC123"
          maxLength={6}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          hint={codeError ? undefined : "When the camera can’t read it."}
          error={codeError ?? undefined}
        />
        <Button type="submit" loading={checking}>
          Let in
        </Button>
      </form>
    </div>
  );
}
