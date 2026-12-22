"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCan } from "@/components/admin/AdminFrame";
import { Fact, Failed, MoreFailed, Rows, date, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Icon, Input, Skeleton, Tag, useToast } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import {
  consoleInstitutionBank,
  consoleStatements,
  institutionPayouts,
  markInstitutionPaid,
  type BankFull,
  type ConsoleInstitution,
  type InstitutionPayout,
} from "@/lib/api/institutions";
import { money } from "@/lib/api/shops";
import { paiseOf } from "@/lib/api/vendor";
import { rupeeInput } from "@/lib/gigs";
import { monthText, plural, signedMoney } from "@/lib/institutions";

const UTR_MIN = 4;
const UTR_MAX = 40;
const NOTE_MAX = 200;

/** The last 4 digits, and the full number for people who pay institutions. Every look is audited. */
function Bank({ i }: { i: ConsoleInstitution }) {
  const onSignedOut = useOnSignedOut();
  const canPay = useCan("payouts.manage");
  const [full, setFull] = useState<BankFull | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!i.bank) return <p className={styles.muted}>No bank account yet. Its representatives add one on its earnings page.</p>;

  async function reveal() {
    setBusy(true);
    setError(null);
    try {
      setFull(await consoleInstitutionBank(i.id));
    } catch (err) {
      if (!onSignedOut(err)) setError(formError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <dl className={styles.facts}>
        <Fact label="Name on the account" value={i.bank.holderName} />
        <Fact label="Account" value={full ? full.accountNumber : `•••• ${i.bank.last4}`} />
        <Fact label="IFSC" value={i.bank.ifsc} />
      </dl>
      {canPay && !full && (
        <div className={styles.actions}>
          <span className={styles.muted}>Looking at the full number is recorded in the audit log.</span>
          <Button variant="secondary" loading={busy} onClick={() => void reveal()}>
            Show full account number
          </Button>
        </div>
      )}
      {error && (
        <p className={styles.note} data-tone="danger" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/** After Ruxstar sends the bank transfer itself: the amount comes out of the available balance. */
function MarkPaid({ i, onPaid, onBalanceStale }: { i: ConsoleInstitution; onPaid: (payout: InstitutionPayout) => void; onBalanceStale: () => void }) {
  const onSignedOut = useOnSignedOut();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [utr, setUtr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [amountRefused, setAmountRefused] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  const available = i.balance.available;
  const paise = paiseOf(amount);
  const amountProblem = paise === null || paise < 1 ? "Enter the amount sent." : paise > available ? `At most ${money(available)}, the available balance.` : null;
  const utrProblem = utr.trim().length < UTR_MIN ? "Enter the transfer's UTR." : null;

  if (!i.bank || available <= 0) {
    return <p className={styles.muted}>{i.bank ? "Nothing is available to pay yet." : "It can be paid once it has a bank account."}</p>;
  }
  if (!open) {
    return (
      <div className={styles.actions}>
        <Button icon={<Icon name="wallet" size={18} />} onClick={() => setOpen(true)}>
          Record a payment
        </Button>
      </div>
    );
  }

  async function save() {
    if (amountProblem || utrProblem || paise === null) return;
    setBusy(true);
    setFailure(null);
    setAmountRefused(null);
    try {
      const payout = await markInstitutionPaid(i.id, { amount: paise, utr: utr.trim(), ...(note.trim() ? { note: note.trim() } : {}) }, key.current);
      key.current = newIdempotencyKey();
      setOpen(false);
      setAmount("");
      setUtr("");
      setNote("");
      onPaid(payout);
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (onSignedOut(err)) return;
      const problem = formError(err);
      if (problem.field === "amount") {
        setAmountRefused(problem.message);
        onBalanceStale();
      } else setFailure(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className={styles.reason}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p className={styles.muted}>Send the bank transfer first, then record it here with its UTR. The institution&apos;s representatives are told and see it with the UTR.</p>
      <Input
        label="Amount sent (₹)"
        inputMode="decimal"
        value={amount}
        hint={`Up to ${money(available)}`}
        error={amountRefused ?? (amount ? (amountProblem ?? undefined) : undefined)}
        onChange={(e) => {
          setAmount(rupeeInput(e.target.value));
          setAmountRefused(null);
        }}
      />
      <Input label="UTR" value={utr} maxLength={UTR_MAX} autoComplete="off" spellCheck={false} error={utr && utrProblem ? utrProblem : undefined} onChange={(e) => setUtr(e.target.value.toUpperCase())} />
      <Input label="Note (optional)" value={note} maxLength={NOTE_MAX} onChange={(e) => setNote(e.target.value)} />
      {failure && (
        <p className={styles.note} data-tone="danger" role="alert">
          {failure}
        </p>
      )}
      <div className={styles.actions}>
        <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button type="submit" loading={busy} disabled={!!amountProblem || !!utrProblem}>
          Record payment
        </Button>
      </div>
    </form>
  );
}

function Payouts({ id, added }: { id: string; added: InstitutionPayout[] }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => institutionPayouts(id, cursor), [id]);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<InstitutionPayout>(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={2} height={56} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  const all = [...added, ...items.filter((p) => !added.some((a) => a.id === p.id))];
  if (all.length === 0) return <p className={styles.muted}>Not paid yet.</p>;
  return (
    <ul className={styles.list}>
      {all.map((p) => (
        <li key={p.id} className={styles.item}>
          <div className={styles.row} data-disabled>
            <span className={styles.whoRow}>
              <span className={styles.name}>{money(p.amount)}</span>
              <span className={`${styles.muted} ${styles.line}`}>{[`UTR ${p.utr}`, date(p.paidAt), p.note].filter(Boolean).join(" · ")}</span>
            </span>
          </div>
        </li>
      ))}
      {hasMore && (
        <li>
          <Button variant="ghost" loading={loadingMore} onClick={more}>
            Show more
          </Button>
        </li>
      )}
      {moreFailed && <MoreFailed onRetry={more} />}
    </ul>
  );
}

function Statements({ id }: { id: string }) {
  const { data, error, reload } = useLoad(() => consoleStatements(id), id);
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Skeleton height={56} radius={14} />;
  if (data.length === 0) return <p className={styles.muted}>No statements yet. The first appears when a linked student buys something.</p>;
  return (
    <ul className={styles.list}>
      {data.map((s) => (
        <li key={s.month} className={styles.item}>
          <Link href={`/admin/institutions/${id}/statements/${s.month}`} className={styles.row}>
            <span className={styles.whoRow}>
              <span className={styles.name}>{monthText(s.month)}</span>
              <span className={`${styles.muted} ${styles.line}`}>{`${plural(s.totals.count, "entry", "entries")} · ${signedMoney(s.totals.net)}`}</span>
            </span>
            {s.status === "open" && <Tag tone="neutral">Open</Tag>}
            <Icon name="chevron-right" size={20} className={styles.chevron} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Balances, the bank account, payments made and monthly statements. */
export function Money({ i, onChanged }: { i: ConsoleInstitution; onChanged: () => void }) {
  const toast = useToast();
  const canPay = useCan("payouts.manage");
  const [added, setAdded] = useState<InstitutionPayout[]>([]);
  return (
    <>
      <section className={styles.group}>
        <h2 className={styles.subtitle}>Balances</h2>
        <dl className={styles.facts}>
          <Fact label="This month so far" value={i.balance.pending < 0 ? signedMoney(i.balance.pending) : money(i.balance.pending)} warn={i.balance.pending < 0} />
          <Fact label="Available to pay" value={money(i.balance.available)} />
          <Fact label="Paid out" value={money(i.balance.paidOut)} />
        </dl>
      </section>

      <section className={styles.group}>
        <h2 className={styles.subtitle}>Bank account</h2>
        <Bank i={i} />
      </section>

      <section className={styles.group}>
        <h2 className={styles.subtitle}>Payments</h2>
        {canPay && (
          <MarkPaid
            i={i}
            onPaid={(payout) => {
              setAdded((list) => [payout, ...list]);
              toast(`${money(payout.amount)} recorded as paid.`, "success");
              onChanged();
            }}
            onBalanceStale={onChanged}
          />
        )}
        <Payouts id={i.id} added={added} />
      </section>

      <section className={styles.group}>
        <h2 className={styles.subtitle}>Statements</h2>
        <Statements id={i.id} />
      </section>
    </>
  );
}
