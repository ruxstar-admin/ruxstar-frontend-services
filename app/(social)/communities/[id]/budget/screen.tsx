"use client";

import { useCallback, useState } from "react";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Input, Segmented, useToast } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { addClubMoney, clubBudget, clubMoney, getCommunity, removeClubMoney, type ClubBudget, type ClubMoney } from "@/lib/api/communities";
import { money } from "@/lib/api/shops";
import { paiseOf, rupeeInput } from "@/lib/api/vendor";
import { exact } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";

const KINDS = [
  { value: "spent", label: "Money spent" },
  { value: "budget", label: "Add to budget" },
] as const satisfies readonly { value: ClubMoney["kind"]; label: string }[];

const MIN = 100;
const NOTE_MAX = 120;

function AddForm({ clubId, canGive, onSaved }: { clubId: string; canGive: boolean; onSaved: (now: ClubBudget) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [kind, setKind] = useState<ClubMoney["kind"]>(canGive ? "budget" : "spent");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const paise = paiseOf(amount);
  const ready = paise !== null && paise >= MIN && note.trim().length >= 3;

  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      onSaved(await addClubMoney(clubId, { kind, amount: paise, note: note.trim() }));
      setAmount("");
      setNote("");
      toast(kind === "budget" ? "Added to the budget." : "Spending written down.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className={`${vendor.card} ${vendor.form}`}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {canGive ? <Segmented label="What to write down" options={KINDS} value={kind} onChange={setKind} /> : <h2 className={vendor.rowTitle}>Money spent</h2>}
      <Input label="Amount" prefix="₹" inputMode="decimal" value={amount} hint="At least ₹1" onChange={(e) => setAmount(rupeeInput(e.target.value))} />
      <Input
        label="What it is for"
        value={note}
        maxLength={NOTE_MAX}
        placeholder={kind === "budget" ? "For example: first term" : "For example: banners for the tech fest"}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className={vendor.actions}>
        <Button type="submit" loading={busy} disabled={!ready}>
          {kind === "budget" ? "Add to budget" : "Save spending"}
        </Button>
      </div>
    </form>
  );
}

function Line({ clubId, line, onRemoved }: { clubId: string; line: ClubMoney; onRemoved: (now: ClubBudget) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      onRemoved(await removeClubMoney(clubId, line.id));
      toast("Taken off.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
      setBusy(false);
    }
  };

  return (
    <li>
      <div className={vendor.row}>
        <span className={vendor.rowText}>
          <span className={vendor.rowTitle}>{line.note}</span>
          <span className={vendor.muted}>{`${line.kind === "budget" ? "Added" : "Spent"} by ${line.by.name} · ${exact(line.at)}`}</span>
        </span>
        <strong>{`${line.kind === "budget" ? "+" : "−"}${money(line.amount)}`}</strong>
      </div>
      {line.canRemove && (
        <div className={vendor.actions}>
          {asking ? (
            <>
              <Button variant="ghost" disabled={busy} onClick={() => setAsking(false)}>
                Keep it
              </Button>
              <Button variant="danger" loading={busy} onClick={() => void remove()}>
                Yes, take it off
              </Button>
            </>
          ) : (
            <Button variant="ghost" onClick={() => setAsking(true)}>
              Take off
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function Lines({ clubId, onRemoved }: { clubId: string; onRemoved: (now: ClubBudget) => void }) {
  const load = useCallback((cursor?: string) => clubMoney(clubId, cursor), [clubId]);
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(load);
  if (loading) return <Loading rows={2} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={vendor.muted}>Nothing written down yet.</p>;
  return (
    <>
      <ul className={`${vendor.card} ${vendor.rows}`}>
        {items.map((line) => (
          <Line
            key={line.id}
            clubId={clubId}
            line={line}
            onRemoved={(now) => {
              setItems((list) => list.filter((x) => x.id !== line.id));
              onRemoved(now);
            }}
          />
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

/** A club's budget: its college's representatives give money, its heads write down what they spend. Only a record. */
export function BudgetScreen({ id }: { id: string }) {
  const { data, error, reload, setData } = useLoad(async () => {
    const [club, budget] = await Promise.all([getCommunity(id), clubBudget(id)]);
    return { club, budget };
  }, id);
  const [added, setAdded] = useState(0);
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const { club, budget } = data;
  const changed = (now: ClubBudget) => setData((d) => (d ? { ...d, budget: now } : d));
  const over = budget.left < 0;
  return (
    <div className={vendor.page}>
      <Back href={`/communities/${club.id}`}>{club.name}</Back>
      <h1 className={vendor.title}>Budget</h1>
      <p className={vendor.faint}>
        {`${club.parent?.name ?? "The college"}’s representatives give the budget and the club’s heads write down what they spend. Only they can see this. It is a record: no money moves through Ruxstar.`}
      </p>
      <dl className={`${vendor.card} ${vendor.stats}`}>
        <div>
          <dt>Budget</dt>
          <dd>{money(budget.budget)}</dd>
        </div>
        <div>
          <dt>Spent</dt>
          <dd>{money(budget.spent)}</dd>
        </div>
        <div>
          <dt>{over ? "Over the budget" : "Left"}</dt>
          <dd>{money(Math.abs(budget.left))}</dd>
        </div>
      </dl>
      <AddForm
        clubId={club.id}
        canGive={budget.canGive}
        onSaved={(now) => {
          changed(now);
          setAdded((n) => n + 1);
        }}
      />
      <Lines key={added} clubId={club.id} onRemoved={changed} />
    </div>
  );
}
