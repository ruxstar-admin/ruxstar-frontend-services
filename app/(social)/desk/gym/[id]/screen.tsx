"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Input, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Back } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { GateCamera } from "@/components/events/GateCamera";
import { deskBack, useGymDesk } from "@/components/gym/desk";
import { formError } from "@/lib/api/account";
import { newIdempotencyKey } from "@/lib/api/client";
import { deskCheckins, deskStats, scanPass, type Checkin, type CheckinResult } from "@/lib/api/gym";
import { dayShort, deskMemberHref, istToday, plural, SCAN_OUTCOME, timeText } from "@/lib/gym";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";
import shop from "@/components/shop/shop.module.css";
import turf from "@/components/turf/turf.module.css";
import events from "@/components/events/events.module.css";

/** The same pass held in front of the camera is read many times a second; it counts once in this window. */
const REPEAT_MS = 4000;
/** The result stays up this long, then the desk goes back to "ready". */
const PANEL_MS = 8000;

interface Panel {
  tone: "success" | "warning" | "danger";
  title: string;
  message: string;
  member: CheckinResult["member"];
}

const fromResult = (res: CheckinResult): Panel => ({ ...SCAN_OUTCOME[res.result], message: res.message, member: res.member });

function Stats({ gymId, bump }: { gymId: string; bump: number }) {
  const { data, error, reload } = useLoad(() => deskStats(gymId), `${gymId}:${bump}`);
  if (error && !data) {
    return (
      <p className={order.faint}>
        {`Couldn’t load the numbers: ${formError(error).message} `}
        <button type="button" className={events.textLink} onClick={reload}>
          Try again
        </button>
      </p>
    );
  }
  if (!data) return <Skeleton height={120} radius={16} />;
  return (
    <>
      <div className={events.count} aria-live="polite">
        <span className={events.countBig}>{`${data.checkinsToday.toLocaleString("en-IN")} in`}</span>
        <span className={order.small}>{`today · ${plural(data.checkinsThisWeek, "check-in")} this week`}</span>
      </div>
      <div className={turf.totals}>
        <Tag tone="success">{`${data.active.toLocaleString("en-IN")} active`}</Tag>
        {data.frozenToday > 0 && <Tag>{`${data.frozenToday.toLocaleString("en-IN")} frozen today`}</Tag>}
        {data.expiringIn7Days > 0 && <Tag tone="warning">{`${data.expiringIn7Days.toLocaleString("en-IN")} ending in 7 days`}</Tag>}
        {data.upcoming > 0 && <Tag>{`${data.upcoming.toLocaleString("en-IN")} starting soon`}</Tag>}
        <Tag>{`${plural(data.joinedThisMonth, "member")} joined this month`}</Tag>
      </div>
    </>
  );
}

function PasteCode({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const [code, setCode] = useState("");
  return (
    <section className={order.news} aria-label="Paste a pass">
      <strong>Paste or type a pass code</strong>
      <form
        className={events.lookup}
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) onCode(code.trim());
        }}
      >
        <Input
          label="Pass code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          autoFocus
          hint="What the member’s QR code reads, for a scanner that types it in. It works for a minute after it shows."
        />
        <Button type="submit" disabled={!code.trim()}>
          Check
        </Button>
      </form>
      <div>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
    </section>
  );
}

function Scanner({ gymId, canOpen, onCheckedIn }: { gymId: string; canOpen: boolean; onCheckedIn: () => void }) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [checking, setChecking] = useState(false);
  const [pasting, setPasting] = useState(false);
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

  const check = useCallback(
    (code: string) => {
      const now = Date.now();
      if (busy.current || (code === last.current.data && now - last.current.at < REPEAT_MS)) return;
      last.current = { data: code, at: now };
      busy.current = true;
      setChecking(true);
      scanPass(gymId, code, newIdempotencyKey())
        .then(
          (res) => {
            show(fromResult(res));
            if (res.result === "checked_in") onCheckedIn();
          },
          (err: unknown) => show({ tone: "danger", title: "Couldn’t check", message: formError(err).message, member: null }),
        )
        .finally(() => {
          busy.current = false;
          setChecking(false);
        });
    },
    [gymId, show, onCheckedIn],
  );

  return (
    <section className={order.section} aria-label="Scan a pass">
      <h2 className={order.overline}>Scan a pass</h2>
      {panel ? (
        <div className={events.outcome} data-tone={panel.tone} role="alert">
          <span className={events.outcomeTitle}>{panel.title}</span>
          {panel.member && <strong>{[panel.member.name, panel.member.plan, `#${panel.member.orderNo}`].join(" · ")}</strong>}
          <span>{panel.message}</span>
          {panel.member && <span>{`Until ${dayShort(panel.member.endDate)} · ${plural(panel.member.visits, "visit")}`}</span>}
          <div className={order.actions}>
            <Button variant="secondary" onClick={() => setPanel(null)}>
              Next member
            </Button>
            {panel.member && canOpen && (
              <ButtonLink href={deskMemberHref(panel.member.membershipId)} variant="ghost">
                Open membership
              </ButtonLink>
            )}
          </div>
        </div>
      ) : (
        checking && <p className={order.small}>Checking…</p>
      )}
      <GateCamera onRead={check} paused={!!panel || pasting} />
      {pasting ? (
        <PasteCode
          onClose={() => setPasting(false)}
          onCode={(code) => {
            setPasting(false);
            check(code);
          }}
        />
      ) : (
        <div className={order.actions}>
          <Button variant="secondary" icon={<Icon name="search" size={16} />} onClick={() => setPasting(true)}>
            Paste a code
          </Button>
        </div>
      )}
    </section>
  );
}

function CheckinRow({ item, canOpen }: { item: Checkin; canOpen: boolean }) {
  const inner = (
    <>
      <span className={order.rowIcon}>
        <Icon name={item.method === "pass" ? "ticket" : "check"} size={20} />
      </span>
      <span className={order.rowText}>
        <span className={order.rowTitle}>{item.customerName}</span>
        <span className={order.small}>{[timeText(item.at), item.plan, item.method === "pass" ? "Scanned pass" : "Checked in at the desk"].join(" · ")}</span>
        <span className={order.faint}>{`#${item.orderNo}`}</span>
      </span>
      {canOpen && <Icon name="chevron-right" size={18} />}
    </>
  );
  return canOpen ? (
    <Link href={deskMemberHref(item.membershipId)} className={order.row}>
      {inner}
    </Link>
  ) : (
    <div className={order.row}>{inner}</div>
  );
}

function Checkins({ gymId, date, canOpen }: { gymId: string; date: string; canOpen: boolean }) {
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => deskCheckins(gymId, date, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
  if (loading) return <Skeleton height={72} radius={16} />;
  if (error && items.length === 0) {
    return (
      <div className={social.failed} role="alert">
        <p>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (items.length === 0) return <p className={order.faint}>No one has checked in yet.</p>;
  return (
    <>
      <ul className={order.rows}>
        {items.map((item) => (
          <li key={item.id}>
            <CheckinRow item={item} canOpen={canOpen} />
          </li>
        ))}
      </ul>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={72} radius={16} />}
    </>
  );
}

/**
 * A gym's front desk for its owner and team: today's numbers, scanning members' passes with the camera (or pasting
 * the code), and who has checked in on a day. What each person sees comes from the team permissions.
 */
export function GymDeskScreen({ id }: { id: string }) {
  const { gyms, gym, can } = useGymDesk(id);
  const [today] = useState(() => istToday());
  const [date, setDate] = useState(today);
  const [bump, setBump] = useState(0);
  const dateId = useId();
  const back = deskBack(gym, id);
  const refresh = useCallback(() => setBump((n) => n + 1), []);

  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [refresh]);

  if (!gym) {
    if (gyms.error && !gyms.data) {
      return (
        <div className={order.page}>
          <Back href="/desk/gym">Gyms</Back>
          <div className={social.failed} role="alert">
            <p>{formError(gyms.error).message}</p>
            <Button variant="secondary" onClick={gyms.reload}>
              Try again
            </Button>
          </div>
        </div>
      );
    }
    if (gyms.data) {
      return (
        <Empty title="You can’t run this gym">
          <p>Only its owner and team members the owner adds can open its desk.</p>
          <ButtonLink href="/desk/gym" variant="secondary">
            Gyms
          </ButtonLink>
        </Empty>
      );
    }
    return (
      <div className={order.page} aria-busy>
        <Skeleton height={120} radius={16} />
        <Skeleton height={240} radius={16} />
      </div>
    );
  }

  const members = can("gym.members");
  const checkin = can("gym.checkin");

  return (
    <div className={order.page}>
      <Back href={back.href}>{back.label}</Back>
      <div className={order.titleRow}>
        <h1 className={order.title}>{gym.name}</h1>
        {!gym.owner && <Tag>Team</Tag>}
      </div>
      {gym.status !== "live" && <p className={order.faint}>{gym.status === "draft" ? "Not published yet: no one can join until it is." : "Suspended by Ruxstar: no one can join it for now."}</p>}

      {members && <Stats gymId={id} bump={bump} />}
      {checkin && <Scanner gymId={id} canOpen={members} onCheckedIn={refresh} />}

      {checkin && (
        <section className={order.section} aria-label="Check-ins">
          <div className={order.titleRow}>
            <h2 className={order.overline}>{date === today ? "Checked in today" : `Checked in on ${dayShort(date)}`}</h2>
          </div>
          <div className={shop.filter}>
            <label className={shop.filterLabel} htmlFor={dateId}>
              Day
            </label>
            <input id={dateId} className={shop.filterControl} data-set type="date" max={today} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            {date !== today && (
              <Button variant="ghost" onClick={() => setDate(today)}>
                Today
              </Button>
            )}
          </div>
          <Checkins key={`${date}:${bump}`} gymId={id} date={date} canOpen={members} />
        </section>
      )}

      {members && (
        <ul className={order.rows}>
          <li>
            <Link href={`/desk/gym/${id}/members`} className={order.row}>
              <span className={order.rowIcon}>
                <Icon name="users" size={20} />
              </span>
              <span className={order.rowText}>
                <span className={order.rowTitle}>Members</span>
                <span className={order.small}>Active, ending soon, starting soon and past</span>
              </span>
              <Icon name="chevron-right" size={18} />
            </Link>
          </li>
        </ul>
      )}
      {!members && !checkin && (
        <Empty title="Nothing to do here yet">
          <p>Ask the owner to let you see members or check them in.</p>
        </Empty>
      )}
    </div>
  );
}
