"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Needs } from "@/components/admin/AdminFrame";
import { Failed, MoreFailed, Rows, styles } from "@/components/admin/parts";
import { useStatusParam } from "@/components/admin/use-status";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { ButtonLink, Icon, Input, Segmented, Skeleton, Tag } from "@/components/ui";
import { money } from "@/lib/api/shops";
import { STORE_API, type ConsoleProduct, type ProductStatus } from "@/lib/api/store";
import { PERISHABLE_LABEL, plural, PRODUCT_STATUS, STORE_KIND, type StoreModule } from "@/lib/store";

type Status = ProductStatus | "all";
type Filter = { status?: ProductStatus; q?: string; shop?: string };

const STATUSES: { value: Status; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live", label: "On sale" },
  { value: "hidden", label: "Off sale" },
  { value: "removed", label: "Taken down" },
];

function Results({ filter, module }: { filter: Filter; module: StoreModule }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => STORE_API[module].consoleProducts(filter, cursor), [filter, module]);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages<ConsoleProduct>(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={5} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) {
    return (
      <p className={styles.empty}>
        {filter.q ? "No product matches that. Try another word from its title." : `Products ${module === "grocery" ? "grocery stores" : "local shops"} add show up here.`}
      </p>
    );
  }

  return (
    <ul className={styles.list}>
      {items.map((p) => {
        const status = PRODUCT_STATUS[p.status];
        const stock = p.variants.reduce((s, v) => s + v.stock, 0);
        return (
          <li key={p.id} className={styles.item}>
            <Link href={`${STORE_KIND[module].adminProducts}/${p.id}`} className={styles.row}>
              <Avatar name={p.title} url={p.photo?.url ?? null} size={44} />
              <span className={styles.whoRow}>
                <span className={styles.name}>{p.title}</span>
                <span className={`${styles.muted} ${styles.line}`}>
                  {`${p.business.name} · ${p.city} · from ${money(p.priceFrom)} · ${plural(p.variants.length, p.grocery ? "pack" : "variant")} · ${stock} in stock`}
                </span>
              </span>
              <span className={styles.tags}>
                {p.grocery?.perishable && <Tag>{PERISHABLE_LABEL}</Tag>}
                <Tag tone={status.tone}>{status.label}</Tag>
              </span>
              <Icon name="chevron-right" size={20} className={styles.chevron} />
            </Link>
          </li>
        );
      })}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </ul>
  );
}

/** Every local shop or grocery product, newest first, searchable by title and filtered by status; one store's when opened from it. They go live without review. */
export function StoreProductsScreen({ shop, module = "shop" }: { shop?: string; module?: StoreModule }) {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useStatusParam<ProductStatus>(STATUSES);
  const kind = STORE_KIND[module];
  const grocery = module === "grocery";

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const filter: Filter = { ...(q ? { q } : {}), ...(status === "all" ? {} : { status }), ...(shop ? { shop } : {}) };

  return (
    <Needs need="businesses.view">
      <div className={styles.page}>
        <h1 className={styles.title}>{grocery ? "Grocery products" : "Shop products"}</h1>
        {shop && (
          <div className={styles.actions}>
            <ButtonLink href={`${kind.adminStores}/${shop}`} variant="ghost" icon={<Icon name="arrow-left" size={18} />}>
              {`Back to the ${kind.word}`}
            </ButtonLink>
            <ButtonLink href={kind.adminProducts} variant="ghost">
              {grocery ? "Every store’s products" : "Every shop’s products"}
            </ButtonLink>
          </div>
        )}
        <div className={styles.toolbar}>
          <Input label="Find a product" placeholder="Product title" type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={60} autoComplete="off" />
          <Segmented label="Status" options={STATUSES} value={status} onChange={setStatus} />
        </div>
        <Results key={`${status}:${q}:${shop ?? ""}`} filter={filter} module={module} />
      </div>
    </Needs>
  );
}
