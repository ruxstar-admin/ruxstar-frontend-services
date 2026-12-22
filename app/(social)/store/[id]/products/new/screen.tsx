"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { ButtonLink } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { useStoreDesk } from "@/components/store/desk";
import { GroceryProductForm } from "@/components/store/GroceryProductForm";
import { ProductForm } from "@/components/store/ProductForm";
import { newIdempotencyKey } from "@/lib/api/client";
import { createGroceryProduct, createProduct, groceryRules, STORE_API, setProductPhoto, storeRules, type GroceryRules, type StoreRules, type VendorProduct } from "@/lib/api/store";
import { STORE_KIND, type StoreModule } from "@/lib/store";
import vendor from "@/components/vendor/vendor.module.css";

type Rules = { module: "shop"; rules: StoreRules } | { module: "grocery"; rules: GroceryRules };

const loadRules = async (module: StoreModule): Promise<Rules> =>
  module === "grocery" ? { module, rules: await groceryRules() } : { module, rules: await storeRules() };

/** The owner adds a product: its words, options and variant table (or a grocery product's aisle and packs), and a photo. */
export function NewProductScreen({ id, module = "shop" }: { id: string; module?: StoreModule }) {
  const router = useRouter();
  const { stores, store } = useStoreDesk(id, module);
  const rules = useLoad(() => loadRules(module), module);
  const key = useRef(newIdempotencyKey());
  const list = STORE_KIND[module].deskProducts(id);

  if (stores.data && !store?.owner) {
    return (
      <Empty title="Only the owner adds products">
        <p>You can change products and stock the owner lets you.</p>
        <ButtonLink href={list} variant="secondary">
          Products
        </ButtonLink>
      </Empty>
    );
  }
  if (rules.error && !rules.data) return <Failed error={rules.error} onRetry={rules.reload} />;
  if (!rules.data || !stores.data) return <Loading rows={6} />;

  const made = async (product: VendorProduct, photo: Blob | null) => {
    key.current = newIdempotencyKey();
    // The product is made; a photo that fails can be added again from its page.
    if (photo) await (module === "grocery" ? STORE_API.grocery.setProductPhoto : setProductPhoto)(product.id, photo).catch(() => undefined);
    router.replace(list);
  };
  const r = rules.data;
  return (
    <div className={vendor.page}>
      <Back href={list}>Products</Back>
      <h1 className={vendor.title}>Add a product</h1>
      {r.module === "grocery" ? (
        <GroceryProductForm product={null} rules={r.rules} canPhoto onSave={async (body, _changed, photo) => made(await createGroceryProduct(id, body, key.current), photo)} />
      ) : (
        <ProductForm product={null} rules={r.rules} canPhoto onSave={async (body, _changed, photo) => made(await createProduct(id, body, key.current), photo)} />
      )}
    </div>
  );
}
