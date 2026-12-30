"use client";

import Link from "next/link";
import { useState } from "react";
import { BetaTag, Button, ButtonLink, Icon, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useBusinessChoice } from "@/components/vendor/business-choice";
import { useFilters } from "@/components/vendor/use-filters";
import { Back, Cover, Failed, Loading, Toggle } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { betaModules, MODULE_LABEL } from "@/lib/api/shops";
import { canOpen, inStatus, myBusinesses, setBusinessOpen, statusOf, vendorCatalog, type Business } from "@/lib/api/vendor";
import { ResumeSignup } from "@/components/vendor/ResumeSignup";
import { businessLinks, moreBusinessLinks } from "@/lib/vendor-links";
import { setupLine } from "@/lib/vendor-setup";
import styles from "@/components/vendor/vendor.module.css";

const STATUSES = [
  { status: "open", label: "Open", none: "No open businesses" },
  { status: "closed", label: "Closed", none: "No closed businesses" },
  { status: "draft", label: "Drafts", none: "No drafts" },
] as const;

/** Matches the API's cap. */
const MAX_BUSINESSES = 10;

function subtitleOf(b: Business) {
  if (b.status === "draft") return setupLine(b);
  return [MODULE_LABEL[b.module], b.location?.city].filter(Boolean).join(" · ");
}

/** A business's shortcuts: what it sells and its orders, the rest under More. A draft goes on with its setup. */
function CardLinks({ b, onOrders }: { b: Business; onOrders: () => void }) {
  if (b.status === "draft") {
    return (
      <div className={styles.businessLinks}>
        <Link href={`/vendor/businesses/${b.id}`} aria-label={`Resume setup of ${b.name}`}>
          Resume setup
        </Link>
      </div>
    );
  }
  return (
    <>
      <div className={styles.businessLinks}>
        {businessLinks(b).map((l) => (
          // Print orders share one list, so it opens on this shop.
          <Link key={l.label} href={l.href} aria-label={`${l.label} of ${b.name}`} onClick={l.href === "/vendor/orders" ? onOrders : undefined}>
            {l.label}
          </Link>
        ))}
      </div>
      <details className={styles.businessMore}>
        <summary aria-label={`More for ${b.name}`}>More</summary>
        <div className={styles.businessLinks}>
          {moreBusinessLinks(b).map((l) => (
            <Link key={l.label} href={l.href} aria-label={`${l.label} of ${b.name}`}>
              {l.label}
            </Link>
          ))}
        </div>
      </details>
    </>
  );
}

/** Every business as a card, each with its own Open switch and shortcuts, and Add business at the top. Same as the app. */
export function BusinessesScreen() {
  const onSignedOut = useOnSignedOut();
  const { data, error, reload, setData } = useLoad(myBusinesses);
  const catalog = useLoad(() => vendorCatalog());
  const beta = betaModules(catalog.data?.categories ?? []);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [failure, setFailure] = useState<string | null>(null);
  const [params, setFilters] = useFilters();
  const [, chooseBusiness] = useBusinessChoice(data);
  const filter = STATUSES.find((s) => s.status === params.get("status"));

  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const patch = (id: string, changes: Partial<Business>) => setData((list) => (list ?? []).map((b) => (b.id === id ? { ...b, ...changes } : b)));
  const mark = (id: string, on: boolean) =>
    setBusy((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const toggle = async (b: Business, open: boolean) => {
    setFailure(null);
    patch(b.id, { open });
    mark(b.id, true);
    try {
      patch(b.id, await setBusinessOpen(b.id, open));
    } catch (err) {
      patch(b.id, { open: !open });
      if (!onSignedOut(err)) setFailure(formError(err).message);
      reload();
    } finally {
      mark(b.id, false);
    }
  };

  const canAdd = data.length < MAX_BUSINESSES;
  const shown = filter ? data.filter((b) => inStatus(b, filter.status)) : data;

  return (
    <div className={styles.page}>
      {filter && <Back href="/vendor">Dashboard</Back>}
      <div className={styles.head}>
        <h1 className={styles.title}>Businesses</h1>
        {canAdd && data.length > 0 && (
          <ButtonLink href="/vendor/businesses/new" icon={<Icon name="plus" size={18} />}>
            Add business
          </ButtonLink>
        )}
      </div>
      {failure && (
        <p className={styles.error} role="alert">
          {failure}
        </p>
      )}
      {canAdd && <ResumeSignup />}
      {data.length > 0 && (
        <div className={styles.chips} role="group" aria-label="Which businesses">
          <button type="button" className={styles.chip} aria-pressed={!filter} onClick={() => setFilters({ status: undefined })}>
            {`All (${data.length})`}
          </button>
          {STATUSES.map((s) => (
            <button key={s.status} type="button" className={styles.chip} aria-pressed={filter === s} onClick={() => setFilters({ status: s.status })}>
              {`${s.label} (${data.filter((b) => inStatus(b, s.status)).length})`}
            </button>
          ))}
        </div>
      )}
      {filter && data.length > 0 && !shown.length ? (
        <Empty title={filter.none}>
          <Button variant="secondary" onClick={() => setFilters({ status: undefined })}>
            Show all businesses
          </Button>
        </Empty>
      ) : data.length ? (
        <ul className={styles.businessGrid}>
          {shown.map((b) => {
            const status = statusOf(b);
            const switchable = canOpen(b);
            return (
              <li key={b.id} className={styles.businessCard}>
                <Link href={`/vendor/businesses/${b.id}`} aria-label={`${b.name}, ${status.label}`}>
                  <span className={styles.businessCover}>
                    <Cover business={b} />
                    {!switchable && (
                      <span className={styles.businessBadge}>
                        <Tag tone={status.tone}>{status.label}</Tag>
                      </span>
                    )}
                  </span>
                  <span className={styles.businessBody}>
                    <span className={styles.businessName}>
                      {b.name}
                      {beta.has(b.module) && <BetaTag />}
                    </span>
                    <span className={styles.rowLine}>{subtitleOf(b)}</span>
                  </span>
                </Link>
                <CardLinks b={b} onOrders={() => chooseBusiness(b.id)} />
                {switchable && (
                  <div className={styles.businessToggle}>
                    <span data-open={b.open || undefined}>{b.open ? "Open" : "Closed"}</span>
                    <Toggle checked={b.open} disabled={busy.has(b.id)} label={`${b.name} open`} onChange={(on) => void toggle(b, on)} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="Open your first business">
          <p>Each business runs in one category. If you do two things, like printing and a clothing shop, add a business for each.</p>
          <ButtonLink href="/vendor/businesses/new" icon={<Icon name="plus" size={18} />}>
            Add business
          </ButtonLink>
        </Empty>
      )}
      {!canAdd && <p className={styles.faint}>{`You have the most businesses one vendor can run (${MAX_BUSINESSES}).`}</p>}
    </div>
  );
}
