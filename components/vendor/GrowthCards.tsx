"use client";

import Link from "next/link";
import { useState } from "react";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { Icon } from "@/components/ui";
import { reviewSummary, vendorCustomers, vendorDemand, vendorVisits } from "@/lib/api/vendor-dashboard";
import { conversionText, ratingText, visitsCounted } from "@/lib/vendor-growth";
import { dayName, lastDays, PERIODS } from "@/lib/vendor-money";
import { Failed, Loading } from "./parts";
import { useLoad } from "./use-load";
import earnings from "./earnings.module.css";
import styles from "./vendor.module.css";

/** Ratings, with one tap to the reviews that wait for a reply. */
function Ratings({ business }: { business?: string }) {
  const { data, error, reload } = useLoad(() => reviewSummary(business));
  return (
    <>
      <h2 className={styles.overline}>Reviews</h2>
      {error && !data ? (
        <Failed error={error} onRetry={reload} />
      ) : !data ? (
        <Loading rows={1} />
      ) : data.count === 0 ? (
        <p className={styles.muted}>No reviews yet.</p>
      ) : (
        <>
          {data.businesses.length > 1 && <p className={styles.muted}>{`All businesses: ${ratingText(data)}`}</p>}
          <ul className={styles.rows}>
            {data.businesses.map((b) => (
              <li key={b.id}>
                <Link href={`/vendor/businesses/${b.id}/reviews${b.unanswered ? "?unanswered=1" : ""}`} className={styles.row}>
                  <Icon name="star" size={20} />
                  <span className={styles.rowText}>
                    <span className={styles.rowTitle}>{b.name}</span>
                    <span className={styles.rowLine}>{ratingText(b)}</span>
                  </span>
                  <Icon name="chevron-right" size={18} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** Tips from demand nearby. Nothing shows until enough people are behind a number. */
function DemandTips({ business }: { business?: string }) {
  const { data } = useLoad(() => vendorDemand(business));
  if (!data?.tips.length) return null;
  const several = new Set(data.tips.map((t) => t.business.id)).size > 1;
  return (
    <>
      <h2 className={styles.overline}>Demand near you</h2>
      <div className={styles.card}>
        <ul className={styles.rows}>
          {data.tips.map((t) => (
            <li key={`${t.business.id}|${t.title}`} className={styles.rowText}>
              <span className={styles.rowTitle}>{t.title}</span>
              <span className={styles.rowLine}>{several ? `${t.business.name} · ${t.detail}` : t.detail}</span>
            </li>
          ))}
        </ul>
        <p className={styles.faint}>From the last 4 weeks, added up. We never show single customers or shops.</p>
      </div>
    </>
  );
}

/** Ratings, new and returning customers, and page visits with how many bought. Same as the app. */
export function GrowthCards({ business }: { business?: string }) {
  const [period, setPeriod] = useState("30");
  const days = lastDays(Number(period));
  const key = `${days.from}:${days.to}`;
  const customers = useLoad(() => vendorCustomers(days, business), key);
  const visits = useLoad(() => vendorVisits(days, business), key);
  const people = customers.data;
  const seen = visits.data;
  const counted = seen && visitsCounted(seen);

  return (
    <>
      <Ratings business={business} />
      <DemandTips business={business} />

      <h2 className={styles.overline}>Customers and visits</h2>
      <FilterRow label="Which days">
        <FilterSelect label="Period" value={period} options={PERIODS.map((p) => ({ value: String(p.days), label: p.label }))} onChange={setPeriod} />
      </FilterRow>

      {customers.error && !people ? (
        <Failed error={customers.error} onRetry={customers.reload} />
      ) : !people ? (
        <Loading rows={1} />
      ) : (
        <div className={styles.card}>
          <h3 className={styles.cardHead}>Customers</h3>
          {people.new + people.returning ? (
            <dl className={styles.stats}>
              <div>
                <dt>New</dt>
                <dd>{people.new}</dd>
              </div>
              <div>
                <dt>Returning</dt>
                <dd>{people.returning}</dd>
              </div>
            </dl>
          ) : (
            <p className={styles.muted}>No customers in these days.</p>
          )}
          {!business && people.businesses.length > 1 && (
            <table className={earnings.table}>
              <caption className={styles.overline}>By business</caption>
              <thead>
                <tr>
                  <th scope="col">Business</th>
                  <th scope="col">New</th>
                  <th scope="col">Returning</th>
                </tr>
              </thead>
              <tbody>
                {people.businesses.map((b) => (
                  <tr key={b.id}>
                    <td>{b.name}</td>
                    <td>{b.new}</td>
                    <td>{b.returning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className={styles.faint}>
            {`New customers bought for the first time in these days. Returning ones had bought before. Each person counts once, and orders refunded in full don't count.${
              !business && people.businesses.length > 1 ? " The totals cover all your businesses together, so they can differ from the rows added up." : ""
            }`}
          </p>
        </div>
      )}

      {visits.error && !seen ? (
        <Failed error={visits.error} onRetry={visits.reload} />
      ) : !seen ? (
        <Loading rows={1} />
      ) : (
        <div className={styles.card}>
          <h3 className={styles.cardHead}>Page visits</h3>
          {!counted ? (
            <p className={styles.muted}>Not enough data yet. Visits are counted from now on.</p>
          ) : seen.visitors === 0 ? (
            <p className={styles.muted}>No visits in these days.</p>
          ) : (
            <dl className={styles.stats}>
              <div>
                <dt>Views</dt>
                <dd>{seen.views}</dd>
              </div>
              <div>
                <dt>Visitors</dt>
                <dd>{seen.visitors}</dd>
              </div>
              <div>
                <dt>Conversion</dt>
                <dd>{conversionText(seen)}</dd>
              </div>
            </dl>
          )}
          {counted && !business && seen.businesses.length > 1 && (
            <table className={earnings.table}>
              <caption className={styles.overline}>By business</caption>
              <thead>
                <tr>
                  <th scope="col">Business</th>
                  <th scope="col">Visitors</th>
                  <th scope="col">Conversion</th>
                </tr>
              </thead>
              <tbody>
                {seen.businesses.map((b) => (
                  <tr key={b.id}>
                    <td>{b.name}</td>
                    <td>{b.visitors}</td>
                    <td>{conversionText(b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {counted && seen.since! > seen.from && <p className={styles.faint}>{`Visits are counted from ${dayName(seen.since!)}. Earlier days aren't included.`}</p>}
          {counted && (
            <p className={styles.faint}>
              {`Conversion = visitors who bought after visiting ÷ all visitors${seen.visitors ? ` (${seen.buyers} ÷ ${seen.visitors})` : ""}. Your own visits aren't counted.`}
            </p>
          )}
        </div>
      )}
    </>
  );
}
