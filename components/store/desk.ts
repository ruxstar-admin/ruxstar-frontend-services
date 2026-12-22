"use client";

import { useLoad } from "@/components/vendor/use-load";
import { STORE_API, type DeskStore } from "@/lib/api/store";
import { STORE_KIND, type StoreModule } from "@/lib/store";

/**
 * What the owner allows someone on the team to do at a local shop. The owner may do everything. Grocery stores have the
 * same ones under `grocery.`; screens ask in the shop's words and `can` checks the module's.
 */
export type StorePermission = "store.orders" | "store.move" | "store.cancel" | "store.returns" | "store.stock" | "store.products";

/** The stores you can run, and what you may do at `id`. */
export function useStoreDesk(id?: string, module: StoreModule = "shop") {
  const stores = useLoad(() => STORE_API[module].deskStores(), module === "shop" ? "store-desk" : `${module}-desk`);
  const store: DeskStore | null = id ? (stores.data?.find((s) => s.id === id) ?? null) : null;
  const prefix = STORE_KIND[module].permission;
  const can = (permission: StorePermission) => !!store && (store.owner || store.permissions.includes(permission.replace(/^store\./, `${prefix}.`)));
  return { stores, store, can };
}

export const deskBack = (store: DeskStore | null, id: string, module: StoreModule = "shop") =>
  store?.owner ? { href: `/vendor/businesses/${id}`, label: "Business" } : { href: STORE_KIND[module].desk, label: module === "grocery" ? "Stores" : "Shops" };
