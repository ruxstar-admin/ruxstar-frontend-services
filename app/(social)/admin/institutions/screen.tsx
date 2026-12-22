"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Needs, useCan } from "@/components/admin/AdminFrame";
import { Failed, MoreFailed, Rows, date, styles } from "@/components/admin/parts";
import { InstitutionMark } from "@/components/institutions/InstitutionRow";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, Icon, Input, Segmented, Skeleton, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import {
  consoleInstitutions,
  runInstitutionShares,
  type ConsoleInstitutionFilters,
  type ConsoleInstitutionRow,
  type InstitutionStatus,
} from "@/lib/api/institutions";
import { cardLine, CITY_MAX, NAME_MAX, plural } from "@/lib/institutions";

const TABS: { value: InstitutionStatus; label: string }[] = [
  { value: "pending", label: "To check" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Turned down" },
  { value: "suspended", label: "On hold" },
];

function Results({ filters }: { filters: ConsoleInstitutionFilters }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => consoleInstitutions(filters, cursor), [filters]);
  const searching = Boolean(filters.q || filters.city);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<ConsoleInstitutionRow>(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={5} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) {
    return (
      <p className={styles.empty}>
        {searching ? "No institution matches that. Names match from the start." : filters.status === "pending" ? "Nothing waiting. Institutions people register show up here." : "None here."}
      </p>
    );
  }

  return (
    <ul className={styles.list}>
      {items.map((i) => (
        <li key={i.id} className={styles.item}>
          <Link href={`/admin/institutions/${i.id}`} className={styles.row}>
            <InstitutionMark name={i.name} logo={i.logo} />
            <span className={styles.whoRow}>
              <span className={styles.name}>{i.name}</span>
              <span className={`${styles.muted} ${styles.line}`}>{`${cardLine(i)} · asked ${date(i.createdAt)}`}</span>
            </span>
            <Icon name="chevron-right" size={20} className={styles.chevron} />
          </Link>
        </li>
      ))}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </ul>
  );
}

/** Books shares now instead of waiting for the daily job. Safe to repeat. */
function RunShares() {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("institutions.manage");
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());
  if (!canManage) return null;

  async function run() {
    setBusy(true);
    try {
      const done = await runInstitutionShares(key.current);
      key.current = newIdempotencyKey();
      toast(`Booked ${plural(done.shares, "share")} and ${plural(done.clawbacks, "clawback")}; closed ${plural(done.closed, "month")}.`, "success");
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="secondary" loading={busy} icon={<Icon name="clock" size={18} />} onClick={() => void run()}>
      Run shares now
    </Button>
  );
}

/** Institutions by status, newest first, by the start of the name and by city: the ones waiting to be checked by default. */
export function InstitutionsScreen() {
  const [status, setStatus] = useState<InstitutionStatus>("pending");
  const [text, setText] = useState("");
  const [cityText, setCityText] = useState("");
  const [search, setSearch] = useState<{ q?: string; city?: string }>({});

  useEffect(() => {
    const t = setTimeout(() => {
      const q = text.trim();
      const city = cityText.trim();
      setSearch({ ...(q ? { q } : {}), ...(city ? { city } : {}) });
    }, 300);
    return () => clearTimeout(t);
  }, [text, cityText]);

  const filters = useMemo<ConsoleInstitutionFilters>(() => ({ status, ...search }), [status, search]);

  return (
    <Needs need="institutions.view">
      <div className={styles.page}>
        <div className={styles.head}>
          <h1 className={styles.title}>Institutions</h1>
          <RunShares />
        </div>
        <div className={styles.toolbar}>
          <Input label="Find an institution" placeholder="Institution name" type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={NAME_MAX} autoComplete="off" />
          <Input label="City" placeholder="Any city" value={cityText} onChange={(e) => setCityText(e.target.value)} maxLength={CITY_MAX} autoComplete="off" />
        </div>
        <Segmented label="Show" options={TABS} value={status} onChange={setStatus} />
        <Results key={JSON.stringify(filters)} filters={filters} />
      </div>
    </Needs>
  );
}
