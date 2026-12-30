"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { SkeletonRows } from "@/app/(social)/notifications/screen";
import { InvoiceTable } from "@/components/invoices/InvoiceTable";
import { formError } from "@/lib/api/account";
import { exportVendorInvoices, vendorInvoices, type InvoiceKind, type VendorInvoiceFilter } from "@/lib/api/invoices";
import { myBusinesses, type Business } from "@/lib/api/vendor";
import { exportScope, saleKind, saleKindLabel, type InvoiceAudience } from "@/lib/invoices";
import { Back } from "@/components/vendor/parts";
import { useFilters } from "@/components/vendor/use-filters";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/invoices/invoices.module.css";

const KINDS: { value: InvoiceKind | ""; label: string }[] = [
  { value: "", label: "Every type" },
  { value: "tax_invoice", label: "Tax invoices" },
  { value: "bill_of_supply", label: "Bills of supply" },
  { value: "credit_note", label: "Credit notes" },
];
type InvoiceModule = NonNullable<VendorInvoiceFilter["module"]>;
const MONTHS_BACK = 24;

/** Today as YYYY-MM-DD in India time, the time the documents and the CSV use. */
const todayInIndia = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const monthName = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const monthLabel = (month: string) => monthName.format(new Date(`${month}-15T12:00:00+05:30`));
const two = (n: number) => String(n).padStart(2, "0");

function recentMonths(): string[] {
  const [year, month] = todayInIndia().split("-").map(Number) as [number, number];
  return Array.from({ length: MONTHS_BACK }, (_, i) => {
    const index = year * 12 + (month - 1) - i;
    return `${Math.floor(index / 12)}-${two((index % 12) + 1)}`;
  });
}

/** The month's first and last day; the API reads a plain day as the whole day in India. */
function monthBounds(month: string) {
  const [year, m] = month.split("-").map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${two(lastDay)}` };
}

/** April to today: GST's financial year, and inside the export's one-year limit. */
function financialYearSoFar() {
  const to = todayInIndia();
  const [year, month] = to.split("-").map(Number) as [number, number];
  const first = month >= 4 ? year : year - 1;
  return { from: `${first}-04-01`, to, label: `${first}-${two((first + 1) % 100)} so far` };
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void }) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <select id={id} className={styles.select} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface Picked {
  month: string;
  kind: InvoiceKind | "";
  only: InvoiceModule | "";
  business: string;
}

function List({ month, kind, only, business, showBusiness, audience }: Picked & { showBusiness: boolean; audience: InvoiceAudience }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback(
    (cursor?: string) =>
      vendorInvoices({ ...(kind ? { kind } : {}), ...(business ? { business } : {}), ...(only ? { module: only } : {}), ...(month ? monthBounds(month) : {}) }, cursor),
    [kind, business, only, month],
  );
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <SkeletonRows count={3} />;
  if (error && items.length === 0) {
    return (
      <div className={vendor.card}>
        <p className={vendor.error} role="alert">
          {formError(error).message}
        </p>
        <div>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      </div>
    );
  }
  const filtered = !!(month || kind || business || only);
  if (items.length === 0) {
    return (
      <div className={vendor.card}>
        <strong>{filtered ? "Nothing matches" : "No GST documents yet"}</strong>
        <p className={vendor.muted}>
          {filtered ? "Try another month, type or business, or clear the filters." : "Ruxstar issues a GST invoice in your business's name for every paid order, and a credit note for every refund."}
        </p>
      </div>
    );
  }
  return (
    <>
      <InvoiceTable items={items} audience={audience} caption={month ? `Documents from ${monthLabel(month)}` : "Your documents, newest first"} showBusiness={showBusiness} />
      {error && (
        <p className={vendor.error} role="alert">
          {formError(error).message}
        </p>
      )}
      {hasMore && (
        <div className={styles.more}>
          <Button variant="secondary" loading={loadingMore} onClick={more}>
            Show more
          </Button>
        </div>
      )}
    </>
  );
}

/**
 * Every GST document issued in the vendor's businesses' names, by month, type, kind and business, with the CSV for GST returns.
 * The filters are in the address, so coming back from an order or a document keeps them. Same as the app.
 * `freelance` is the same under Freelancing, for freelancers who can't open the vendor portal.
 */
export function VendorInvoicesScreen({ freelance = false }: { freelance?: boolean }) {
  const onSignedOut = useOnSignedOut();
  const months = useMemo(() => recentMonths(), []);
  const [params, setFilters] = useFilters();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (freelance) return;
    let live = true;
    myBusinesses().then(
      (list) => live && setBusinesses(list),
      (err: unknown) => live && onSignedOut(err),
    );
    return () => {
      live = false;
    };
  }, [onSignedOut, freelance]);

  const kinds = [...new Set(businesses.map((b) => saleKind(b.module)))];
  const month = months.find((m) => m === params.get("month")) ?? "";
  const kind = KINDS.find((k) => k.value === params.get("type"))?.value ?? "";
  const only: InvoiceModule | "" = kinds.find((k) => k === params.get("kind")) ?? "";
  const at = businesses.find((b) => b.id === params.get("business") && (!only || saleKind(b.module) === only));
  const business = at?.id ?? "";
  // A kind or business in the address means nothing until the businesses are here.
  const waiting = !businesses.length && !!(params.get("kind") || params.get("business")) && !freelance;

  const period = month ? { ...monthBounds(month), label: monthLabel(month) } : financialYearSoFar();
  const narrowed = !!(kind || only || business);
  const scope = exportScope([period.label, kind && KINDS.find((k) => k.value === kind)?.label, only && saleKindLabel(only), at?.name]);

  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const csv = await exportVendorInvoices({ from: period.from, to: period.to, ...(business ? { business } : {}), ...(kind ? { kind } : {}), ...(only ? { module: only } : {}) });
      saveFile(csv, `ruxstar-gst-${period.from}-to-${period.to}${narrowed ? "-filtered" : ""}.csv`);
    } catch (err) {
      if (!onSignedOut(err)) setExportError(formError(err).message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className={vendor.page}>
      {freelance && <Back href="/freelance">Freelancing</Back>}
      <div className={vendor.head}>
        <div>
          <h1 className={vendor.title}>GST invoices</h1>
          <p className={vendor.muted}>Tax invoices, bills of supply and credit notes Ruxstar issued in your business&apos;s name. Ruxstar&apos;s own fee invoices aren&apos;t here.</p>
        </div>
      </div>
      <div className={styles.filters}>
        <Choice label="Month" value={month} onChange={(next) => setFilters({ month: next })} options={[{ value: "", label: "Any month" }, ...months.map((m) => ({ value: m, label: monthLabel(m) }))]} />
        <Choice label="Type" value={kind} onChange={(next) => setFilters({ type: next })} options={KINDS} />
        {kinds.length > 1 && (
          <Choice
            label="Kind"
            value={only}
            onChange={(next) => setFilters({ kind: next, business: undefined })}
            options={[{ value: "" as const, label: "Every kind" }, ...kinds.map((k) => ({ value: k, label: saleKindLabel(k) }))]}
          />
        )}
        {businesses.length > 1 && (
          <Choice
            label="Business"
            value={business}
            onChange={(next) => setFilters({ business: next })}
            options={[{ value: "", label: "Every business" }, ...businesses.filter((b) => !only || saleKind(b.module) === only).map((b) => ({ value: b.id, label: b.name }))]}
          />
        )}
        <Button variant="secondary" icon={<Icon name="download" size={18} />} loading={exporting} onClick={() => void exportCsv()}>
          {`Export ${period.label} as CSV`}
        </Button>
        {(month || narrowed) && (
          <Button variant="ghost" onClick={() => setFilters({ month: undefined, type: undefined, kind: undefined, business: undefined })}>
            Clear filters
          </Button>
        )}
      </div>
      <p className={vendor.faint} aria-live="polite">
        {`The CSV will have: ${scope}. `}
        {narrowed
          ? "It leaves out everything else, so clear the filters for your full GST return."
          : "For your GST return: every invoice, bill of supply and credit note in that period, one row per item, amounts in rupees."}
      </p>
      {exportError && (
        <p className={vendor.error} role="alert">
          {exportError}
        </p>
      )}
      {waiting ? <SkeletonRows count={3} /> : <List key={`${month}|${kind}|${business}|${only}`} month={month} kind={kind} only={only} business={business} showBusiness={businesses.length > 1} audience={freelance ? "freelance" : "vendor"} />}
    </div>
  );
}
