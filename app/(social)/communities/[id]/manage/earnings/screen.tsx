"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Managed } from "@/components/institutions/manage";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Icon, Input, Tag, useToast } from "@/components/ui";
import { Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { institutionEarnings, institutionStatements, repPayouts, setInstitutionBank, type Earnings, type Institution, type RepPayout } from "@/lib/api/institutions";
import { money } from "@/lib/api/shops";
import { monthText, plural, signedMoney, statementHref, windowText } from "@/lib/institutions";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

const ACCOUNT = /^[0-9]{9,18}$/;
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const HOLDER_MIN = 2;
const HOLDER_MAX = 100;

type BankErrors = Partial<Record<"holderName" | "accountNumber" | "confirm" | "ifsc", string>>;

function BankForm({ institution, onSaved, onCancel }: { institution: Institution; onSaved: (earnings: Earnings) => void; onCancel?: () => void }) {
  const onSignedOut = useOnSignedOut();
  const [holderName, setHolderName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [errors, setErrors] = useState<BankErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const key = useRef(newIdempotencyKey());

  const save = async () => {
    const found: BankErrors = {
      holderName: holderName.trim().length < HOLDER_MIN ? "Enter the name on the account." : undefined,
      accountNumber: ACCOUNT.test(accountNumber) ? undefined : "Enter 9 to 18 digits.",
      confirm: confirm === accountNumber ? undefined : "The numbers don't match.",
      ifsc: IFSC.test(ifsc) ? undefined : "Enter an 11-character IFSC, like HDFC0001234.",
    };
    setErrors(found);
    setFailure(null);
    if (Object.values(found).some(Boolean)) return;
    setSaving(true);
    try {
      const saved = await setInstitutionBank(institution.id, { holderName: holderName.trim(), accountNumber, ifsc }, key.current);
      key.current = newIdempotencyKey();
      onSaved(saved);
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (onSignedOut(err)) return;
      const problem = formError(err);
      if (problem.field === "holderName" || problem.field === "accountNumber" || problem.field === "ifsc") setErrors({ [problem.field]: problem.message });
      else setFailure(problem.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className={vendor.form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Input label="Name on the account" value={holderName} maxLength={HOLDER_MAX} autoComplete="off" error={errors.holderName} onChange={(e) => setHolderName(e.target.value)} />
      <Input
        label="Account number"
        value={accountNumber}
        inputMode="numeric"
        autoComplete="off"
        maxLength={18}
        error={errors.accountNumber}
        onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
      />
      <Input
        label="Account number again"
        value={confirm}
        inputMode="numeric"
        autoComplete="off"
        maxLength={18}
        error={errors.confirm}
        onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ""))}
      />
      <Input label="IFSC" value={ifsc} autoComplete="off" maxLength={11} error={errors.ifsc} onChange={(e) => setIfsc(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
      <p className={vendor.faint}>It has to be the institution&apos;s own account. Only the last 4 digits are shown again.</p>
      {failure && (
        <p className={vendor.error} role="alert">
          {failure}
        </p>
      )}
      <div className={vendor.actions}>
        <Button type="submit" loading={saving}>
          Save account
        </Button>
        {onCancel && (
          <Button variant="ghost" disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function Bank({ institution, bank, onSaved }: { institution: Institution; bank: Earnings["bank"]; onSaved: (earnings: Earnings) => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const saved = (next: Earnings) => {
    setEditing(false);
    onSaved(next);
    toast("Bank account saved.", "success");
  };
  const ready = institution.status === "verified";
  return (
    <section className={styles.panel}>
      <h2 className={vendor.section}>Bank account</h2>
      {bank && !editing ? (
        <>
          <dl className={styles.facts}>
            <div>
              <dt>Name</dt>
              <dd>{bank.holderName}</dd>
            </div>
            <div>
              <dt>Account</dt>
              <dd>{`•••• ${bank.last4}`}</dd>
            </div>
            <div>
              <dt>IFSC</dt>
              <dd>{bank.ifsc}</dd>
            </div>
          </dl>
          {ready && (
            <div>
              <Button variant="secondary" onClick={() => setEditing(true)}>
                Change account
              </Button>
            </div>
          )}
        </>
      ) : !ready ? (
        <p className={vendor.muted}>You can add one once Ruxstar verifies the institution.</p>
      ) : (
        <>
          {!bank && <p className={vendor.muted}>Ruxstar pays the available balance into this account.</p>}
          <BankForm institution={institution} onSaved={saved} onCancel={bank ? () => setEditing(false) : undefined} />
        </>
      )}
    </section>
  );
}

function Statements({ institution }: { institution: Institution }) {
  const { data, error, reload } = useLoad(() => institutionStatements(institution.id), institution.id);
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading rows={2} />;
  if (data.length === 0) return <p className={vendor.muted}>No statements yet. The first appears when a linked student buys something.</p>;
  return (
    <ul className={vendor.rows}>
      {data.map((s) => (
        <li key={s.month}>
          <Link href={statementHref(institution, s.month)} className={vendor.row}>
            <span className={vendor.rowText}>
              <span className={vendor.rowTitle}>{monthText(s.month)}</span>
              <span className={vendor.muted}>{plural(s.totals.count, "purchase")}</span>
            </span>
            {s.status === "open" && <Tag tone="neutral">Open</Tag>}
            <span className={styles.amount} data-minus={s.totals.net < 0 ? true : undefined}>
              {signedMoney(s.totals.net)}
            </span>
            <Icon name="chevron-right" size={20} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const dayText = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** Bank transfers Ruxstar made, newest first, with the UTR to find each in the bank statement. */
function Payouts({ institution }: { institution: Institution }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => repPayouts(institution.id, cursor), [institution.id]);
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages<RepPayout>(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={1} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={vendor.muted}>Nothing paid yet. Ruxstar pays the balance that is ready into the bank account above.</p>;
  return (
    <>
      <ul className={vendor.rows}>
        {items.map((p) => (
          <li key={p.id} className={vendor.row}>
            <span className={vendor.rowText}>
              <span className={vendor.rowTitle}>{dayText(p.paidAt)}</span>
              <span className={vendor.muted}>{`UTR ${p.utr}`}</span>
            </span>
            <span className={styles.amount}>{money(p.amount)}</span>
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

function EarningsBody({ institution }: { institution: Institution }) {
  const { data, error, reload, setData } = useLoad(() => institutionEarnings(institution.id), institution.id);
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading rows={3} />;
  const { balance } = data;
  return (
    <>
      <section className={styles.panel}>
        <dl className={styles.facts}>
          <div>
            <dt>This month so far</dt>
            <dd data-big>{balance.pending < 0 ? signedMoney(balance.pending) : money(balance.pending)}</dd>
          </div>
          <div>
            <dt>Ready to pay out</dt>
            <dd data-big>{money(balance.available)}</dd>
          </div>
          <div>
            <dt>Paid out</dt>
            <dd data-big>{money(balance.paidOut)}</dd>
          </div>
        </dl>
        <p className={vendor.faint}>
          {`The institution gets ${data.sharePercent}% of Ruxstar's commission on what linked students buy, for ${windowText(data.windowDays)} from when each one is linked. A month's shares are ready to pay out once the month closes. Refunds take back their share. Ticket money from its and its clubs' paid events is ready as each event ends.`}
        </p>
      </section>
      <Bank institution={institution} bank={data.bank} onSaved={setData} />
      <h2 className={vendor.section}>Paid out</h2>
      <Payouts institution={institution} />
      <h2 className={vendor.section}>Statements</h2>
      <Statements institution={institution} />
    </>
  );
}

/** What the institution has earned from its students' purchases, where it's paid, and month by month. */
export function EarningsScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <h1 className={vendor.title}>Earnings</h1>
          <EarningsBody institution={i} />
        </>
      )}
    </Managed>
  );
}
