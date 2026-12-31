"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useCan } from "@/components/admin/AdminFrame";
import { count, useLoad } from "@/components/admin/metrics";
import { Failed, styles } from "@/components/admin/parts";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { useMe } from "@/components/social/session";
import { Skeleton } from "@/components/ui";
import { DateRange } from "@/components/vendor/DateRange";
import earnings from "@/components/vendor/earnings.module.css";
import { MODULE_LABEL } from "@/app/(social)/admin/modules/labels";
import { getTrends, type Business, type Trends, type TrendsFilter } from "@/lib/api/admin";
import { money } from "@/lib/api/shops";
import { cityLabel, FIRST_VIEW, GROWTH_PERIODS, growthQuery, listHref, parseView, pointsOf, sumAt, type GrowthView } from "@/lib/growth";
import { dayName, lastDays, shortMoney } from "@/lib/vendor-money";
import { BUSINESS_KINDS } from "./MoreFilters";
import { TrendChart } from "./TrendChart";
import growth from "./growth.module.css";

const keyOf = (userId: string) => `ruxstar.growth.${userId}`;

function readView(userId: string): GrowthView {
  try {
    return parseView(localStorage.getItem(keyOf(userId)), BUSINESS_KINDS);
  } catch {
    // Private browsing can refuse storage; the page still works for this visit.
    return FIRST_VIEW;
  }
}

function Chart({ title, points, series, asMoney, href, open }: { title: string; points: ReturnType<typeof pointsOf>; series: { label: string; total: number; days: number[] }[]; asMoney?: boolean; href?: string; open?: string }) {
  const format = asMoney ? money : count;
  const lines = series.map((s) => ({ label: s.label, values: points.map((p) => sumAt(s.days, p.at)) }));
  const labels = points.map((p) => p.label);
  return (
    <section className={growth.card} aria-label={title}>
      <h2 className={growth.head}>{title}</h2>
      <p className={growth.totals}>
        {series.map((s) => (
          <span key={s.label} className={growth.total}>
            {format(s.total)}
            {series.length > 1 && <small>{s.label}</small>}
          </span>
        ))}
      </p>
      {series.some((s) => s.total) ? (
        <>
          <TrendChart name={title} labels={labels} series={lines} format={format} axis={asMoney ? shortMoney : count} />
          <details className={earnings.more}>
            <summary>See every number</summary>
            <div className={earnings.scroll}>
              <table className={earnings.table}>
                <thead>
                  <tr>
                    <th scope="col">{points.some((p) => p.at.length > 1) ? "Week" : "Day"}</th>
                    {series.map((s) => (
                      <th key={s.label} scope="col">
                        {s.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {labels
                    .map((label, i) => (
                      <tr key={label}>
                        <td>{label}</td>
                        {lines.map((l) => (
                          <td key={l.label}>{format(l.values[i]!)}</td>
                        ))}
                      </tr>
                    ))
                    .reverse()}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <p className={styles.muted}>Nothing in these days.</p>
      )}
      {href && series[0]!.total > 0 && (
        <Link href={href} className={growth.open}>
          {open}
        </Link>
      )}
    </section>
  );
}

function Charts({ data, query }: { data: Trends; query: TrendsFilter }) {
  const points = pointsOf(data.days);
  const { people, businesses, orders, collected, refunded } = data;
  if (!people && !businesses && !orders && !collected) return <p className={styles.empty}>These numbers aren&apos;t in your access.</p>;
  return (
    <div className={growth.charts}>
      {people && <Chart title="People who joined" points={points} series={[{ label: "People", ...people }]} href={listHref("users", query)} open="See these people" />}
      {businesses && <Chart title="Businesses added" points={points} series={[{ label: "Businesses", ...businesses }]} href={listHref("businesses", query)} open="See these businesses" />}
      {orders && <Chart title="Orders and bookings" points={points} series={[{ label: "Orders", ...orders }]} />}
      {collected && refunded && (
        <Chart
          title="Money"
          asMoney
          points={points}
          series={[
            { label: "Collected", ...collected },
            { label: "Refunded", ...refunded },
          ]}
        />
      )}
    </div>
  );
}

/** People, businesses, orders and money over time. The filters are remembered for each account. Same as the app. */
export function Growth() {
  const userId = useMe()?.id ?? "";
  const seesPeople = useCan("users.view");
  const [view, setView] = useState(() => readView(userId));
  const [attempt, setAttempt] = useState(0);
  const change = (next: Partial<GrowthView>) => {
    const to = { ...view, ...next };
    setView(to);
    try {
      localStorage.setItem(keyOf(userId), JSON.stringify(to));
    } catch {
      // As above.
    }
  };

  const { query, problem } = growthQuery(view);
  const asked = query ? JSON.stringify(query) : null;
  const load = useCallback(async () => {
    const q = JSON.parse(asked!) as TrendsFilter;
    return { q, asked, data: await getTrends(q) };
  }, [asked]);
  const { data: got, error } = useLoad(load, asked !== null, attempt);
  const cities = [...new Set([...(got?.data.cities ?? []), ...(view.city ? [view.city] : [])])].sort();

  return (
    <>
      <FilterRow label="What to count">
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
        <FilterSelect
          label="City"
          value={view.city ?? ""}
          options={[{ value: "", label: "All cities" }, ...cities.map((c) => ({ value: c, label: cityLabel(c) }))]}
          onChange={(city) => change({ city: city || undefined })}
        />
      </FilterRow>
      {view.period === "custom" && (
        <div className={growth.dates}>
          <DateRange from={view.from} to={view.to} onChange={(days) => change({ from: days.from, to: days.to })} />
        </div>
      )}
      {problem ? (
        <p className={styles.muted} role="status">
          {problem}
        </p>
      ) : error && got?.asked !== asked ? (
        <Failed error={error} onRetry={() => setAttempt((n) => n + 1)} />
      ) : got?.asked !== asked ? (
        <Skeleton height={320} radius={18} />
      ) : (
        <>
          <p className={styles.muted}>
            {`${dayName(got.q.from)} to ${dayName(got.q.to)}, India time. Orders count once they are paid, or when they are free.`}
            {view.module && seesPeople && " People aren't counted for one module."}
          </p>
          <Charts data={got.data} query={got.q} />
        </>
      )}
    </>
  );
}
