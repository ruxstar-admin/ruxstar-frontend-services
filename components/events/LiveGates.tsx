"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink, Icon, Tag } from "@/components/ui";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { liveGates, scanHistory, type LiveGates, type ScanEntry } from "@/lib/api/events";
import { timeText } from "@/lib/events";
import { usePoll } from "./use-poll";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./events.module.css";

const POLL_MS = 10_000;
type Kind = ScanEntry["kind"];
const KIND: Record<Kind, { label: string; tone: "success" | "neutral" | "warning" | "danger" }> = {
  entry: { label: "In", tone: "success" },
  reentry: { label: "Back in", tone: "success" },
  exit: { label: "Out", tone: "neutral" },
  duplicate: { label: "Scanned again", tone: "warning" },
  refused: { label: "Refused", tone: "danger" },
};

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Scans({ id, gates }: { id: string; gates: LiveGates["gates"] }) {
  const [kind, setKind] = useState<Kind | "">("");
  const [gateId, setGateId] = useState("");
  return (
    <section className={vendor.field} aria-label="Scan history">
      <h2 className={vendor.section}>Scan history</h2>
      <FilterRow label="Scan filters">
        <FilterSelect
          label="Kind"
          value={kind}
          onChange={setKind}
          options={[{ value: "", label: "All scans" }, ...(Object.keys(KIND) as Kind[]).map((k) => ({ value: k, label: KIND[k].label }))]}
        />
        {gates.some((g) => g.id) && (
          <FilterSelect
            label="Gate"
            value={gateId}
            onChange={setGateId}
            options={[{ value: "", label: "All gates" }, ...gates.filter((g) => g.id).map((g) => ({ value: g.id!, label: g.name }))]}
          />
        )}
      </FilterRow>
      <ScanRows key={`${kind}|${gateId}`} id={id} kind={kind || undefined} gateId={gateId || undefined} />
    </section>
  );
}

function ScanRows({ id, kind, gateId }: { id: string; kind?: Kind; gateId?: string }) {
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => scanHistory(id, { kind, gateId }, cursor));
  if (loading) return <Loading rows={2} />;
  if (error && !items.length) return <Failed error={error} onRetry={reload} />;
  if (!items.length) return <p className={vendor.muted}>No scans yet.</p>;
  return (
    <>
      <ul className={styles.tiers}>
        {items.map((s) => (
          <li key={s.id} className={styles.tierRow}>
            <span className={styles.tierText}>
              <span className={styles.tierName}>{s.name ?? "Unknown ticket"}</span>
              <span className={vendor.muted}>{[timeText(s.at), s.gate, s.by, s.manual ? "typed in" : null, s.offline ? "offline" : null].filter(Boolean).join(" · ")}</span>
              {s.reason && <span className={vendor.muted}>{s.reason}</span>}
            </span>
            <Tag tone={KIND[s.kind].tone}>{KIND[s.kind].label}</Tag>
          </li>
        ))}
      </ul>
      {hasMore && (
        <div>
          <Button variant="secondary" loading={loadingMore} onClick={more}>
            Show more
          </Button>
        </div>
      )}
    </>
  );
}

/** How many came, left and are inside, for the whole event and gate by gate. Refreshes every 10 seconds. Same as the app. */
export function LiveGatesScreen({ id }: { id: string }) {
  const onSignedOut = useOnSignedOut();
  const [live, setLive] = useState<LiveGates | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(
    () =>
      void liveGates(id).then(
        (next) => {
          setLive(next);
          setError(null);
        },
        (err: unknown) => !onSignedOut(err) && setError(err),
      ),
    [id, onSignedOut],
  );
  useEffect(load, [load]);
  usePoll(load, POLL_MS);

  if (!live) return error ? <Failed error={error} onRetry={load} /> : <Loading rows={3} />;
  const t = live.totals;
  return (
    <div className={vendor.page}>
      <Back href={`/gate/${id}`}>Back to the gate</Back>
      <div className={vendor.head}>
        <h1 className={vendor.title}>Live gates</h1>
        <span className={vendor.muted}>{error ? `Can’t refresh. Last updated ${timeText(live.at)}` : `Updated ${timeText(live.at)}`}</span>
      </div>

      <section className={vendor.card} aria-label="Whole event">
        {live.exits && (
          <div className={styles.count}>
            <span className={styles.countBig}>{`${live.estimate ? "About " : ""}${t.inside} inside`}</span>
            <span className={vendor.muted}>{`of ${t.tickets} tickets`}</span>
          </div>
        )}
        <dl className={vendor.stats}>
          <Stat label={live.exits ? "First entries" : "Came in"} value={live.exits ? t.first : `${t.first} of ${t.tickets}`} />
          {live.exits && <Stat label="Came back" value={t.reentries} />}
          {live.exits && <Stat label="Exits" value={t.exits} />}
          <Stat label="Scanned again" value={t.duplicates} />
          <Stat label="Refused" value={t.refused} />
        </dl>
      </section>

      {live.estimate && live.exits && (
        <p className={vendor.note}>
          <Icon name="info" size={20} />
          <span>The number inside is an estimate: a phone is behind, a ticket was let in twice, or some exits weren’t scanned.</span>
        </p>
      )}
      {live.doubles > 0 && (
        <div className={vendor.note} data-tone="danger">
          <Icon name="alert" size={20} />
          <div>
            <span>{`${live.doubles} ${live.doubles === 1 ? "ticket was" : "tickets were"} let in on two phones while offline.`}</span>{" "}
            <ButtonLink href={`/gate/${id}/guests?view=doubles`} variant="ghost">
              Check them
            </ButtonLink>
          </div>
        </div>
      )}
      {live.notOut > 0 && (
        <p className={vendor.note}>
          <Icon name="info" size={20} />
          <span>{`The event is over and ${live.notOut} ${live.notOut === 1 ? "person was" : "people were"} never scanned out.`}</span>
        </p>
      )}

      {live.gates.length > 0 && (
        <section className={vendor.field} aria-label="Gates">
          <h2 className={vendor.section}>Gate by gate</h2>
          <ul className={styles.tiers}>
            {live.gates.map((g) => (
              <li key={g.id ?? "none"} className={styles.tierRow}>
                <span className={styles.tierText}>
                  <span className={styles.tierName}>{g.name}</span>
                  <span>{[`${g.first} in`, live.exits ? `${g.reentries} back` : null, live.exits ? `${g.exits} out` : null, `${g.duplicates} again`, `${g.refused} refused`].filter(Boolean).join(" · ")}</span>
                  <span className={vendor.muted}>
                    {`Staff: ${g.staff.assigned} assigned, ${g.staff.signedIn} connected, ${g.staff.onDuty} on duty${g.lastSyncAt ? ` · last heard ${timeText(g.lastSyncAt)}` : ""}`}
                  </span>
                </span>
                {g.delayed && <Tag tone="warning">Delayed</Tag>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Scans id={id} gates={live.gates} />
    </div>
  );
}
