"use client";

import Link from "next/link";
import { ButtonLink, Icon, Tag } from "@/components/ui";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { useBusinessChoice } from "@/components/vendor/business-choice";
import { CreateLinks } from "@/components/vendor/CreateLinks";
import { EarningsCard } from "@/components/vendor/EarningsCard";
import { GrowthCards } from "@/components/vendor/GrowthCards";
import { HelpCard } from "@/components/vendor/HelpCard";
import { DashboardCards } from "@/components/vendor/DashboardCards";
import { Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { MODULE_LABEL, money } from "@/lib/api/shops";
import { inStatus, listOf, MISSING_LABEL, myBusinesses, statusOf, vendorPayments } from "@/lib/api/vendor";
import { indiaDay, whenText } from "@/lib/vendor-dashboard";
import { nextMoney } from "@/lib/vendor-money";
import { COUPON_MODULES, COUPON_WHERE, couponBusinesses } from "@/lib/coupons";
import styles from "@/components/vendor/vendor.module.css";

const COUNTS = [
  { status: "open", label: "Open" },
  { status: "closed", label: "Closed" },
  { status: "draft", label: "Drafts" },
] as const;

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** Counts, what still needs setting up, and the balance. Opening and closing is per business, on Businesses. Same as the app. */
export function VendorDashboard() {
  const businesses = useLoad(myBusinesses);
  const payments = useLoad(vendorPayments);
  const [business, choose] = useBusinessChoice(businesses.data);

  if (businesses.error && !businesses.data) return <Failed error={businesses.error} onRetry={businesses.reload} />;
  if (!businesses.data) return <Loading rows={2} />;

  const all = businesses.data;
  const chosen = all.find((b) => b.id === business);
  const list = chosen ? [chosen] : all;
  const next = nextMoney(payments.data?.upcoming ?? []);
  const held = (payments.data?.upcoming ?? []).filter((u) => u.held);
  const drafts = list.filter((b) => b.status === "draft" && !b.suspension);

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Dashboard</h1>

      {all.length > 1 && (
        <FilterRow label="Which business">
          <FilterSelect
            label="Business"
            value={business ?? ""}
            options={[{ value: "", label: "All businesses" }, ...all.map((b) => ({ value: b.id, label: b.name }))]}
            onChange={(id) => choose(id || undefined)}
          />
        </FilterRow>
      )}

      {list.length > 0 && (
        <ul className={styles.rows}>
          <li>
            <Link href={business ? `/vendor/search?business=${business}` : "/vendor/search"} className={styles.row}>
              <Icon name="search" size={20} />
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>Search</span>
                <span className={styles.rowLine}>Orders, bookings, products and invoices</span>
              </span>
              <Icon name="chevron-right" size={18} />
            </Link>
          </li>
        </ul>
      )}

      {list.length > 0 && <CreateLinks key={`create-${business ?? "all"}`} businesses={list} />}

      {list.length > 0 && <DashboardCards key={business ?? "all"} business={business} businesses={list} />}

      {list.length ? (
        <>
          {chosen ? (
            <Link href={`/vendor/businesses/${chosen.id}`} className={styles.card}>
              <span className={styles.cardHead}>
                {chosen.name}
                <Icon name="chevron-right" size={18} />
              </span>
              <span className={styles.rowLine}>
                <Tag tone={statusOf(chosen).tone}>{statusOf(chosen).label}</Tag> {MODULE_LABEL[chosen.module]}
              </span>
            </Link>
          ) : (
            <div className={styles.tiles}>
              {COUNTS.map(({ status, label }) => (
                <Link key={status} href={`/vendor/businesses?status=${status}`} className={styles.tile}>
                  <span className={styles.tileValue}>{list.filter((b) => inStatus(b, status)).length}</span>
                  <span className={styles.tileLabel}>
                    {label}
                    <Icon name="chevron-right" size={16} />
                  </span>
                </Link>
              ))}
            </div>
          )}

          {drafts.length > 0 && (
            <>
              <h2 className={styles.overline}>Finish setting up</h2>
              <ul className={styles.rows}>
                {drafts.map((b) => (
                  <li key={b.id}>
                    <Link href={`/vendor/businesses/${b.id}`} className={styles.row}>
                      <Icon name="edit" size={20} />
                      <span className={styles.rowText}>
                        <span className={styles.rowTitle}>{b.name}</span>
                        <span className={styles.rowLine}>{b.missing.length ? `Add ${listOf(b.missing.map((m) => MISSING_LABEL[m]))}` : "Ready to publish"}</span>
                      </span>
                      <Icon name="chevron-right" size={18} />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      ) : (
        <div className={styles.card}>
          <h2 className={styles.cardHead}>Open your first business</h2>
          <p className={styles.muted}>Print on demand, events, coaching or stays. You can run up to 10.</p>
          <div>
            <ButtonLink href="/vendor/businesses/new">Add a business</ButtonLink>
          </div>
        </div>
      )}

      {list.length > 0 && <EarningsCard key={`money-${business ?? "all"}`} business={business} />}

      {payments.data && (
        <Link href="/vendor/payments" className={styles.card}>
          <span className={styles.cardHead}>
            {chosen ? "Payments, all businesses" : "Payments"}
            <Icon name="chevron-right" size={18} />
          </span>
          <dl className={styles.stats}>
            <Stat value={money(payments.data.balance.available)} label="Available to withdraw" />
            <Stat value={money(payments.data.balance.pending)} label="Pending" />
            <Stat value={money(payments.data.balance.paidOut)} label="Paid out" />
          </dl>
          {next && <span className={styles.rowLine}>{`Next: ${money(next.amount)} from order #${next.orderNo} can be withdrawn from ${whenText(indiaDay(next.availableAt), next.availableAt).replace(/^To/, "to")}`}</span>}
          {held.length > 0 && (
            <span className={styles.note}>
              <Icon name="alert" size={18} />
              {`${held.length === 1 ? `Order #${held[0]!.orderNo} is` : `${held.length} orders are`} on hold until a problem or return is settled`}
            </span>
          )}
          {!payments.data.payoutMethod && (
            <span className={styles.note}>
              <Icon name="alert" size={18} />
              Add the bank account or UPI ID you get paid to
            </span>
          )}
        </Link>
      )}

      {list.length > 0 && <GrowthCards key={`growth-${business ?? "all"}`} business={business} />}

      <HelpCard business={list.length === 1 ? list[0] : undefined} />

      {couponBusinesses(list).length > 0 && (
        <ul className={styles.rows}>
          <li>
            <Link href="/vendor/coupons" className={styles.row}>
              <Icon name="ticket" size={20} />
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>Coupons</span>
                <span className={styles.rowLine}>{`Discounts on ${listOf(COUPON_MODULES.filter((m) => list.some((b) => b.module === m)).map((m) => COUPON_WHERE[m]))}`}</span>
              </span>
              <Icon name="chevron-right" size={18} />
            </Link>
          </li>
        </ul>
      )}
    </div>
  );
}
