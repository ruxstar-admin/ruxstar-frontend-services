"use client";

import { useCallback, useEffect, useState } from "react";
import { Needs } from "@/components/admin/AdminFrame";
import { Failed, MoreFailed, Rows, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { StoreOrderRow } from "@/components/store/StoreOrderRow";
import { ButtonLink, Icon, Segmented, Skeleton } from "@/components/ui";
import { STORE_API, type ConsoleOrder, type ConsoleOrderFilters } from "@/lib/api/store";
import { STORE_KIND, type StoreModule } from "@/lib/store";
import order from "@/components/shop/order.module.css";

type View = "all" | "open" | "returns" | "rejected" | "cancelled";

const viewsOf = (word: string): { value: View; label: string }[] => [
  { value: "all", label: "All" },
  { value: "open", label: `Waiting for the ${word}` },
  { value: "returns", label: "Open returns" },
  { value: "rejected", label: "Returns turned down" },
  { value: "cancelled", label: "Cancelled" },
];

const filterOf = (view: View, shop?: string, when?: "today" | "week" | "open"): ConsoleOrderFilters => ({
  ...(shop ? { shop } : {}),
  ...(when ? { when } : view === "open" ? { status: "paid" } : view === "cancelled" ? { status: "cancelled" } : {}),
  ...(view === "returns" ? { returns: "open" } : view === "rejected" ? { returns: "rejected" } : {}),
});

function Results({ filter, module }: { filter: ConsoleOrderFilters; module: StoreModule }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => STORE_API[module].consoleOrders(filter, cursor), [filter, module]);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<ConsoleOrder>(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={5} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>No orders here.</p>;

  return (
    <>
      <ul className={order.rows}>
        {items.map((o) => (
          <StoreOrderRow
            key={o.id}
            href={`${STORE_KIND[module].adminOrders}/${o.id}`}
            order={o}
            subtitle={`${o.business.name} · ${o.customer.name}`}
            amount={o.price.total}
            forShop
            module={module}
          />
        ))}
      </ul>
      {hasMore && <div ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </>
  );
}

/** Local shop or grocery orders, newest first: new ones waiting for a store, returns that hold a store's money, and returns a store turned down. */
export function StoreOrdersScreen({ shop, openReturns, when, module = "shop" }: { shop?: string; openReturns?: boolean; when?: "today" | "week" | "open"; module?: StoreModule }) {
  const [view, setView] = useState<View>(openReturns ? "returns" : "all");
  const filter = filterOf(view, shop, when);
  const kind = STORE_KIND[module];
  const grocery = module === "grocery";

  return (
    <Needs need="orders.view">
      <div className={styles.page}>
        <h1 className={styles.title}>{grocery ? "Grocery orders" : "Shop orders"}</h1>
        {shop && (
          <div className={styles.actions}>
            <ButtonLink href={`${kind.adminStores}/${shop}`} variant="ghost" icon={<Icon name="arrow-left" size={18} />}>
              {`Back to the ${kind.word}`}
            </ButtonLink>
            <ButtonLink href={kind.adminOrders} variant="ghost">
              {grocery ? "Every store’s orders" : "Every shop’s orders"}
            </ButtonLink>
          </div>
        )}
        <div className={styles.toolbar}>
          <Segmented label="Show" options={viewsOf(kind.word)} value={view} onChange={setView} />
        </div>
        {when && <p className={styles.note}>{when === "open" ? "Orders still under way." : when === "today" ? "Placed today." : "Placed this week."}</p>}
        <Results key={`${view}:${shop ?? ""}:${when ?? ""}`} filter={filter} module={module} />
      </div>
    </Needs>
  );
}
