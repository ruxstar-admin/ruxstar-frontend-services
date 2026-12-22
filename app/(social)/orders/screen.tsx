"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink, Segmented } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { SkeletonRows } from "@/app/(social)/notifications/screen";
import { OrderRow } from "@/components/shop/OrderParts";
import { StoreOrderRow } from "@/components/store/StoreOrderRow";
import { MyGigOrders } from "@/components/gigs/MyGigOrders";
import { formError } from "@/lib/api/account";
import { myOrders, STATUS_LABEL } from "@/lib/api/orders";
import { STORE_API } from "@/lib/api/store";
import { slotText, STORE_KIND, type StoreModule } from "@/lib/store";
import social from "@/components/social/social.module.css";
import styles from "@/components/shop/order.module.css";

type Tab = "print" | "shops" | "grocery" | "freelance";
const TABS = [
  { value: "print", label: "Print" },
  { value: "shops", label: "Shops" },
  { value: "grocery", label: "Grocery" },
  { value: "freelance", label: "Freelance" },
] as const satisfies readonly { value: Tab; label: string }[];

const loadShopOrders = (cursor?: string) => STORE_API.shop.myStoreOrders("all", cursor);
const loadGroceryOrders = (cursor?: string) => STORE_API.grocery.myStoreOrders("all", cursor);

function PrintOrders() {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages(myOrders);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  return loading ? (
    <SkeletonRows />
  ) : error && items.length === 0 ? (
    <div className={social.failed} role="alert">
      <p>{formError(error).message}</p>
      <Button variant="secondary" onClick={reload}>
        Try again
      </Button>
    </div>
  ) : items.length === 0 ? (
    <Empty title="No orders yet">
      <p>Print shops near you are on Discover. Upload your file, pick options and pay.</p>
      <ButtonLink href="/discover?category=pod" variant="secondary">
        Find a print shop
      </ButtonLink>
    </Empty>
  ) : (
    <ul className={styles.rows}>
      {items.map((o) => (
        <OrderRow key={o.id} href={`/orders/${o.id}`} order={o} subtitle={o.shop.name} amount={o.price.total} labels={STATUS_LABEL} />
      ))}
      {hasMore && <li ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <SkeletonRows count={1} />}
    </ul>
  );
}

const EMPTY: Record<StoreModule, { title: string; text: string; find: string }> = {
  shop: { title: "No shop orders yet", text: "Local shops near you are on Discover. Order for delivery, or pick it up yourself.", find: "Find shops" },
  grocery: { title: "No grocery orders yet", text: "Grocery stores near you are on Discover. Pick a delivery time, or pick it up yourself.", find: "Find grocery stores" },
};

function StoreOrders({ module }: { module: StoreModule }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages(module === "grocery" ? loadGroceryOrders : loadShopOrders);
  const sentinel = useNearEnd(more, hasMore && !error);
  const empty = EMPTY[module];

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  return loading ? (
    <SkeletonRows />
  ) : error && items.length === 0 ? (
    <div className={social.failed} role="alert">
      <p>{formError(error).message}</p>
      <Button variant="secondary" onClick={reload}>
        Try again
      </Button>
    </div>
  ) : items.length === 0 ? (
    <Empty title={empty.title}>
      <p>{empty.text}</p>
      <ButtonLink href={STORE_KIND[module].find} variant="secondary">
        {empty.find}
      </ButtonLink>
    </Empty>
  ) : (
    <ul className={styles.rows}>
      {items.map((o) => (
        <StoreOrderRow
          key={o.id}
          href={STORE_KIND[module].order(o.id)}
          order={o}
          subtitle={o.slot && o.status !== "delivered" && o.status !== "cancelled" ? `${o.business.name} · ${slotText(o.slot)}` : o.business.name}
          amount={o.price.total}
          module={module}
        />
      ))}
      {hasMore && <li ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <SkeletonRows count={1} />}
    </ul>
  );
}

/** Your print orders, local shop orders, grocery orders and freelance orders, newest first. */
export function OrdersScreen({ tab: initial }: { tab: Tab }) {
  const [tab, setTab] = useState<Tab>(initial);

  const pick = (next: Tab) => {
    setTab(next);
    window.history.replaceState(null, "", next === "print" ? "/orders" : `/orders?tab=${next}`);
  };

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Your orders</h1>
      <Segmented label="Which orders" options={TABS} value={tab} onChange={pick} />
      {tab === "shops" ? <StoreOrders key="shop" module="shop" /> : tab === "grocery" ? <StoreOrders key="grocery" module="grocery" /> : tab === "freelance" ? <MyGigOrders /> : <PrintOrders />}
    </div>
  );
}
