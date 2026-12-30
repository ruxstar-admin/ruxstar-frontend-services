"use client";

import { useState } from "react";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { money } from "@/lib/api/shops";
import { vendorEarnings } from "@/lib/api/vendor-dashboard";
import { dayName, lastDays, PERIODS } from "@/lib/vendor-money";
import { DateRange, reversed, type Days } from "./DateRange";
import { EarningsChart } from "./EarningsChart";
import { Failed, Loading } from "./parts";
import { useLoad } from "./use-load";
import earnings from "./earnings.module.css";
import styles from "./vendor.module.css";

const CUSTOM = "custom";

/** What was sold and earned: today, over a period, day by day and for each business. Same as the app. */
export function EarningsCard({ business }: { business?: string }) {
  const [period, setPeriod] = useState("30");
  const [picked, setPicked] = useState<Days>({});
  const days = period === CUSTOM ? picked : lastDays(Number(period));
  const wrong = reversed(days);
  const [asked, setAsked] = useState(days);
  if (!wrong && (asked.from !== days.from || asked.to !== days.to)) setAsked(days);
  const { data, error, reload } = useLoad(() => vendorEarnings(asked, business), `${asked.from}:${asked.to}`);

  return (
    <>
      <h2 className={styles.overline}>Sales and earnings</h2>
      <FilterRow label="Which days">
        <FilterSelect
          label="Period"
          value={period}
          options={[...PERIODS.map((p) => ({ value: String(p.days), label: p.label })), { value: CUSTOM, label: "Choose dates" }]}
          onChange={(next) => {
            if (next === CUSTOM) setPicked(lastDays(Number(period) || 30));
            setPeriod(next);
          }}
        />
      </FilterRow>
      {period === CUSTOM && <DateRange {...picked} onChange={setPicked} />}
      {error && !data ? (
        <Failed error={error} onRetry={reload} />
      ) : !data ? (
        <Loading rows={2} />
      ) : (
        <div className={styles.card}>
          <dl className={styles.stats}>
            <div>
              <dt>{`Today's sales, ${data.today.orders === 1 ? "1 order" : `${data.today.orders} orders`}`}</dt>
              <dd>{money(data.today.sales)}</dd>
            </div>
            <div>
              <dt>Today&apos;s earnings</dt>
              <dd>{money(data.today.earnings)}</dd>
            </div>
          </dl>
          <p className={styles.faint}>
            Today is India time, from midnight. Sales are what customers paid, fees included and before refunds. Earnings are your share after fees, refunds and delivery.
          </p>

          <h3 className={styles.cardHead}>{`${dayName(data.from)} to ${dayName(data.to)}`}</h3>
          {data.orders || data.earnings ? (
            <>
              <EarningsChart days={data.days} />
              <dl className={earnings.lines}>
                <div>
                  <dt>{`Sales, ${data.orders === 1 ? "1 order" : `${data.orders} orders`}`}</dt>
                  <dd>{money(data.sales)}</dd>
                </div>
                <div>
                  <dt>Your share, after Ruxstar&apos;s fees</dt>
                  <dd>{money(data.earnings + data.refunds + data.delivery)}</dd>
                </div>
                {data.refunds !== 0 && (
                  <div>
                    <dt>Refunds</dt>
                    <dd>{`−${money(data.refunds)}`}</dd>
                  </div>
                )}
                {data.delivery !== 0 && (
                  <div>
                    <dt>Riders and couriers</dt>
                    <dd>{`−${money(data.delivery)}`}</dd>
                  </div>
                )}
                <div>
                  <dt>Your earnings</dt>
                  <dd>{money(data.earnings)}</dd>
                </div>
              </dl>
              {!business && data.businesses.length > 1 && (
                <table className={earnings.table}>
                  <caption className={styles.overline}>By business</caption>
                  <thead>
                    <tr>
                      <th scope="col">Business</th>
                      <th scope="col">Sales</th>
                      <th scope="col">Earnings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.businesses.map((b) => (
                      <tr key={b.id}>
                        <td>{b.name}</td>
                        <td>{money(b.sales)}</td>
                        <td>{money(b.earnings)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <details className={earnings.more}>
                <summary>See each day</summary>
                <div className={earnings.scroll}>
                  <table className={earnings.table}>
                    <thead>
                      <tr>
                        <th scope="col">Day</th>
                        <th scope="col">Sales</th>
                        <th scope="col">Earnings</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...data.days].reverse().map((d) => (
                        <tr key={d.day}>
                          <td>{dayName(d.day)}</td>
                          <td>{money(d.sales)}</td>
                          <td>{money(d.earnings)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          ) : (
            <p className={styles.muted}>No sales in these days.</p>
          )}
        </div>
      )}
    </>
  );
}
