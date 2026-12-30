"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Needs, useCan } from "@/components/admin/AdminFrame";
import { Fact, Failed, MoreFailed, ReasonForm, Rows, date, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, Input, Segmented, Skeleton, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { consoleDeposits, decideDeposit, type ConsoleDeposit, type DepositsView } from "@/lib/api/halls";
import { money } from "@/lib/api/shops";

const VIEWS: { value: DepositsView; label: string }[] = [
  { value: "open", label: "To decide" },
  { value: "decided", label: "Decided" },
];

function Deposit({ item, onDone }: { item: ConsoleDeposit; onDone: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("orders.manage");
  const asked = item.deposit.claim?.amount ?? 0;
  const [open, setOpen] = useState(false);
  const [rupees, setRupees] = useState(String(asked / 100));
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());
  const keep = Math.round(Number(rupees || "0") * 100);
  const fits = keep >= 0 && keep <= asked;

  const decide = async (note: string) => {
    if (!fits) return;
    setBusy(true);
    try {
      await decideDeposit(item.id, { keep, note }, key.current);
      key.current = newIdempotencyKey();
      toast(keep ? `The venue keeps ${money(keep)}. Both have been told.` : "The whole deposit goes back. Both have been told.");
      onDone();
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={styles.item}>
      <dl className={styles.facts}>
        <Fact label="Booking" value={`#${item.orderNo} · ${item.hall}, ${item.venue.name}`} />
        <Fact label="Business" value={item.business.name} />
        <Fact label="Customer" value={item.customer.name} />
        <Fact label="Event ended" value={date(item.endAt)} />
        <Fact label="Deposit" value={money(item.deposit.amount)} />
        {item.deposit.claim && <Fact label="Asked to keep" value={`${money(asked)}: ${item.deposit.claim.reason}`} warn={item.deposit.state === "claimed"} />}
        {item.deposit.state === "returned" && <Fact label="Decision" value={`Venue kept ${money(item.deposit.kept)}${item.deposit.note ? `: ${item.deposit.note}` : ""}`} />}
      </dl>
      {canManage &&
        item.deposit.state === "claimed" &&
        (open ? (
          <>
            <Input
              label="Venue keeps (₹)"
              inputMode="decimal"
              value={rupees}
              onChange={(e) => setRupees(e.target.value.replace(/[^\d.]/g, "").slice(0, 9))}
              hint={fits ? `${money(item.deposit.amount - keep)} goes back to the customer` : undefined}
              error={fits ? undefined : `At most ${money(asked)}`}
            />
            <ReasonForm
              prompt="Why? The customer and the venue see it."
              placeholder="For example: the photos show both lights broken."
              confirm="Save the decision"
              busy={busy}
              onSubmit={(note) => void decide(note)}
              onCancel={() => setOpen(false)}
            />
          </>
        ) : (
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => setOpen(true)}>
              Decide
            </Button>
          </div>
        ))}
    </li>
  );
}

function Results({ view }: { view: DepositsView }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => consoleDeposits(view, cursor), [view]);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<ConsoleDeposit>(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={3} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) {
    return <p className={styles.empty}>{view === "open" ? "Nothing to decide. When a venue reports damage after an event, it shows up here." : "Deposits you’ve decided show up here."}</p>;
  }
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <Deposit key={item.id} item={item} onDone={reload} />
      ))}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </ul>
  );
}

/** Function hall deposits a venue asked to keep for damage: what it said, and how much of it goes back. */
export function ConsoleDepositsScreen() {
  const [view, setView] = useState<DepositsView>("open");
  return (
    <Needs need="orders.view">
      <div className={styles.page}>
        <h1 className={styles.title}>Hall deposits</h1>
        <p className={styles.muted}>Ruxstar holds the deposit until 48 hours after the event. Here a venue has reported damage and asked to keep some of it.</p>
        <Segmented label="Which deposits" options={VIEWS} value={view} onChange={setView} />
        <Results key={view} view={view} />
      </div>
    </Needs>
  );
}
