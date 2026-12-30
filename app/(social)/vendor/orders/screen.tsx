"use client";

import { useEffect } from "react";
import { Button, ButtonLink, Segmented } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { SkeletonRows } from "@/app/(social)/notifications/screen";
import { OrderRow } from "@/components/shop/OrderParts";
import { StoreOrderRow } from "@/components/store/StoreOrderRow";
import { DateRange, dayParam, reversed, type Days } from "@/components/vendor/DateRange";
import { useFilters } from "@/components/vendor/use-filters";
import { useBusinessChoice } from "@/components/vendor/business-choice";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { allSales, SHOP_STATUS_LABEL, type Sale, type ShopOrderView } from "@/lib/api/orders";
import { myBusinesses, titleCase } from "@/lib/api/vendor";
import social from "@/components/social/social.module.css";
import styles from "@/components/shop/order.module.css";
import { vendorOrderHref } from "@/lib/vendor-links";
import vendor from "@/components/vendor/vendor.module.css";

const VIEWS = [
  { value: "new", label: "New" },
  { value: "active", label: "In progress" },
  { value: "past", label: "Past" },
] as const;

/** Businesses whose sales are orders; the rest take bookings. */
const SELLS = new Set(["pod", "shop", "grocery"]);

const EMPTY: Record<ShopOrderView, { title: string; message: string }> = {
  new: { title: "No new orders", message: "Paid orders to your shops wait here for you to accept." },
  active: { title: "Nothing in progress", message: "Orders you accepted stay here until they are delivered." },
  past: { title: "No past orders", message: "Delivered, turned down and cancelled orders show here." },
};

function SaleRow({ sale }: { sale: Sale }) {
  if (sale.kind !== "print" && sale.store) {
    const o = sale.store;
    return <StoreOrderRow href={vendorOrderHref(sale.kind, o.id)} order={o} subtitle={`${o.business.name} · ${o.customer.name}`} amount={o.vendorShare} forShop module={sale.kind} />;
  }
  const o = sale.print;
  if (!o) return null;
  return (
    <OrderRow
      href={vendorOrderHref("pod", o.id)}
      order={o}
      subtitle={`${o.shop.name} · ${o.method === "pickup" ? "Pickup" : titleCase(o.address.city)}`}
      amount={o.price.payout}
      labels={SHOP_STATUS_LABEL}
    />
  );
}

function SalesList({ view, business, from, to }: { view: ShopOrderView; business?: string } & Days) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => allSales({ view, business, from, to }, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <SkeletonRows />;
  if (error && items.length === 0) {
    return (
      <div className={social.failed} role="alert">
        <p>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <Empty title={EMPTY[view].title}>
        <p>{from || to ? "Nothing was ordered on these dates. Change or clear them to see more." : EMPTY[view].message}</p>
      </Empty>
    );
  }
  return (
    <ul className={styles.rows}>
      {items.map((sale) => (
        <SaleRow key={(sale.print ?? sale.store)!.id} sale={sale} />
      ))}
      {hasMore && <li ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <SkeletonRows count={1} />}
    </ul>
  );
}

/** Paid orders to every shop you run, each marked with its shop: new ones to accept, ones being made, and past ones. Same as the app's vendor Orders tab. */
export function SalesScreen() {
  const [params, setFilters] = useFilters();
  const view = VIEWS.find((v) => v.value === params.get("view"))?.value ?? "new";
  const days = { from: dayParam(params.get("from")), to: dayParam(params.get("to")) };
  const { data: businesses } = useLoad(myBusinesses);
  const [business, setBusiness] = useBusinessChoice(businesses);
  const booked = businesses?.find((b) => b.id === business && !SELLS.has(b.module));
  const shops = (businesses ?? []).filter((b) => SELLS.has(b.module));
  return (
    <div className={vendor.page}>
      <h1 className={vendor.title}>Orders</h1>
      <Segmented options={VIEWS} value={view} onChange={(next) => setFilters({ view: next })} label="Which orders" />
      {(shops.length > 1 || booked) && (
        <div className={vendor.chips} role="group" aria-label="Which business">
          {[{ id: undefined, name: "All businesses" }, ...shops].map((b) => (
            <button key={b.id ?? "all"} type="button" className={vendor.chip} aria-pressed={business === b.id} onClick={() => setBusiness(b.id)}>
              {b.name}
            </button>
          ))}
        </div>
      )}
      {!booked && <DateRange {...days} onChange={({ from, to }) => setFilters({ from, to })} />}
      {booked ? (
        <Empty title={`${booked.name} takes bookings, not orders`}>
          <p>Open it to see its bookings, or pick a shop above.</p>
          <ButtonLink href={`/vendor/businesses/${booked.id}`}>{`Open ${booked.name}`}</ButtonLink>
        </Empty>
      ) : reversed(days) ? null : (
        <SalesList key={`${view}:${business ?? "all"}:${days.from}:${days.to}`} view={view} business={business} {...days} />
      )}
    </div>
  );
}
