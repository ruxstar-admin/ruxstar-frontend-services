"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MODULE_LABEL } from "@/app/(social)/admin/modules/labels";
import { Needs, useCan } from "@/components/admin/AdminFrame";
import growth from "@/components/admin/growth.module.css";
import { useLoad } from "@/components/admin/metrics";
import { BUSINESS_KINDS } from "@/components/admin/MoreFilters";
import { Fact, Failed, MoreFailed, Rows, styles } from "@/components/admin/parts";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, Icon, Input, Skeleton, Tag, useToast } from "@/components/ui";
import { DateRange } from "@/components/vendor/DateRange";
import { formError } from "@/lib/api/account";
import { earningsSummary, listEarnings, setGatewayRate, type Business, type EarningsFilter, type EarningsSummary } from "@/lib/api/admin";
import { newIdempotencyKey } from "@/lib/api/client";
import { money } from "@/lib/api/shops";
import { earningLines, rateBps, ratePercent } from "@/lib/earnings";
import { GROWTH_PERIODS, growthQuery, type GrowthView } from "@/lib/growth";
import { exact } from "@/lib/time";
import { lastDays } from "@/lib/vendor-money";

const signed = (paise: number) => (paise < 0 ? `-${money(-paise)}` : money(paise));

function Lines({ sums }: { sums: Parameters<typeof earningLines>[0] }) {
  return (
    <dl className={styles.facts}>
      {earningLines(sums).map((l) => (
        <Fact key={l.label} label={l.label} value={l.total ? <strong>{signed(l.amount)}</strong> : signed(l.amount)} warn={l.label === "Ruxstar earns" && l.amount < 0} />
      ))}
    </dl>
  );
}

function RateForm({ rate, onSaved }: { rate: EarningsSummary["rate"]; onSaved: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [text, setText] = useState(rate ? String(rate.bps / 100) : "");
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());

  async function save() {
    const bps = rateBps(text);
    if (bps === null) return setProblem("Enter a rate from 0 to 10, like 2.36.");
    setProblem(undefined);
    setBusy(true);
    try {
      await setGatewayRate(bps, key.current);
      toast("Saved. Payments from now on use this rate.", "success");
      onSaved();
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      key.current = newIdempotencyKey();
      setBusy(false);
    }
  }

  return (
    <form
      className={styles.actions}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Input label="Cashfree fee, % of each payment, GST included" inputMode="decimal" value={text} error={problem} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" variant="secondary" loading={busy}>
        Save rate
      </Button>
    </form>
  );
}

function Summary({ filter }: { filter: EarningsFilter }) {
  const isAdmin = useCan("admin");
  const [attempt, setAttempt] = useState(0);
  const load = useCallback(() => earningsSummary(filter), [filter]);
  const { data, error } = useLoad(load, true, attempt);
  if (!data) return error ? <Failed error={error} onRetry={() => setAttempt((n) => n + 1)} /> : <Skeleton height={220} radius={18} />;
  return (
    <section className={growth.card} aria-label="Total">
      <h2 className={growth.head}>{`${data.orders.toLocaleString("en-IN")} paid ${data.orders === 1 ? "order" : "orders"}`}</h2>
      <Lines sums={data} />
      <p className={styles.note}>
        {data.rate
          ? `Cashfree's fee is estimated at ${ratePercent(data.rate.bps)} of each payment.`
          : "Cashfree's fee isn't taken off yet: an admin has to enter the rate first."}
        {" This is before tax and other costs."}
      </p>
      {isAdmin && <RateForm key={data.rate?.from ?? "none"} rate={data.rate} onSaved={() => setAttempt((n) => n + 1)} />}
    </section>
  );
}

function Orders({ filter }: { filter: EarningsFilter }) {
  const onSignedOut = useOnSignedOut();
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback((cursor?: string) => listEarnings(filter, cursor), [filter]);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages(load);
  const sentinel = useNearEnd(more, hasMore && !error);
  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>No paid orders in these days.</p>;
  return (
    <ul className={styles.list}>
      {items.map((o) => {
        const expanded = open === o.id;
        return (
          <li key={o.id} className={styles.item} data-open={expanded || undefined}>
            <button type="button" className={styles.row} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : o.id)}>
              <span className={styles.whoRow}>
                <span className={styles.name}>{`#${o.orderNo} · ${o.business.name || o.label}`}</span>
                <span className={`${styles.muted} ${styles.line}`}>{`${MODULE_LABEL[o.module]} · ${exact(o.paidAt)}`}</span>
              </span>
              {!o.final && <Tag tone="neutral">Can change</Tag>}
              <Tag tone={o.contribution < 0 ? "danger" : "success"}>{`Earns ${signed(o.contribution)}`}</Tag>
              <Icon name="chevron-down" size={20} className={styles.chevron} />
            </button>
            {expanded && (
              <div className={styles.detail}>
                <Lines sums={o} />
                {o.discount > 0 && <p className={styles.note}>{`Ruxstar paid for a ${money(o.discount)} coupon on this order. It is already taken off.`}</p>}
                {!o.final && <p className={styles.note}>Money for this order is still on hold, so a refund can change these numbers.</p>}
              </div>
            )}
          </li>
        );
      })}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </ul>
  );
}

/** What Ruxstar earns on each order. Same as the app. */
function Earnings() {
  const [view, setView] = useState<GrowthView>({ period: "30" });
  const change = (next: Partial<GrowthView>) => setView((v) => ({ ...v, ...next }));
  const { query, problem } = growthQuery(view);
  const asked = query ? JSON.stringify(query) : null;
  return (
    <>
      <FilterRow label="Which orders">
        <FilterSelect
          label="Period"
          value={view.period}
          options={GROWTH_PERIODS}
          onChange={(period) => change({ period, ...(period === "custom" && view.period !== "custom" ? lastDays(Number(view.period)) : {}) })}
        />
        <FilterSelect
          label="Module"
          value={view.module ?? ""}
          options={[{ value: "", label: "Every module" }, ...BUSINESS_KINDS.map((m) => ({ value: m as string, label: MODULE_LABEL[m] }))]}
          onChange={(m) => change({ module: (m || undefined) as Business["module"] | undefined })}
        />
      </FilterRow>
      {view.period === "custom" && (
        <div className={growth.dates}>
          <DateRange from={view.from} to={view.to} onChange={(days) => change({ from: days.from, to: days.to })} />
        </div>
      )}
      {asked ? (
        <ForDays key={asked} asked={asked} />
      ) : (
        <p className={styles.muted} role="status">
          {problem}
        </p>
      )}
    </>
  );
}

function ForDays({ asked }: { asked: string }) {
  const [filter] = useState(() => JSON.parse(asked) as EarningsFilter);
  return (
    <>
      <Summary filter={filter} />
      <Orders filter={filter} />
    </>
  );
}

export function EarningsScreen() {
  return (
    <Needs need="payouts.view">
      <div className={styles.page}>
        <div className={styles.head}>
          <h1 className={styles.title}>Earnings</h1>
        </div>
        <Earnings />
      </div>
    </Needs>
  );
}
