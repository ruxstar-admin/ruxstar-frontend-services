"use client";

import { useRouter } from "next/navigation";
import { ButtonLink } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { useStoreDesk } from "@/components/store/desk";
import { GroceryProductForm } from "@/components/store/GroceryProductForm";
import { ProductForm } from "@/components/store/ProductForm";
import { ApiError } from "@/lib/api/client";
import {
  deskUpdateGroceryProduct,
  deskUpdateProduct,
  groceryRules,
  STORE_API,
  storeRules,
  type GroceryProductPatch,
  type GroceryRules,
  type ProductPatch,
  type StoreModule,
  type StoreRules,
  type VendorProduct,
} from "@/lib/api/store";
import { STORE_KIND } from "@/lib/store";
import vendor from "@/components/vendor/vendor.module.css";

/** Pages of the desk list a team member's product is looked for in; the desk has no one-product route. */
const SCAN_PAGES = 20;

type Rules = { module: "shop"; rules: StoreRules } | { module: "grocery"; rules: GroceryRules };

const loadRules = async (module: StoreModule): Promise<Rules> =>
  module === "grocery" ? { module, rules: await groceryRules() } : { module, rules: await storeRules() };

/** The owner reads it from their own route; someone on the team finds it in the store's product list. */
async function loadProduct(module: StoreModule, shopId: string, productId: string): Promise<VendorProduct> {
  const api = STORE_API[module];
  try {
    return await api.vendorProduct(productId);
  } catch (err) {
    if (!(err instanceof ApiError && (err.status === 403 || err.status === 404))) throw err;
    let cursor: string | undefined;
    for (let page = 0; page < SCAN_PAGES; page++) {
      const { items, nextCursor } = await api.deskProducts(shopId, {}, cursor);
      const found = items.find((p) => p.id === productId);
      if (found) return found;
      if (!nextCursor) break;
      cursor = nextCursor;
    }
    throw err;
  }
}

/** One product for the owner and the team who may change products: the form and its variants or packs; the photo and deleting are the owner's. */
export function EditProductScreen({ id, productId, module = "shop" }: { id: string; productId: string; module?: StoreModule }) {
  const router = useRouter();
  const { stores, store, can } = useStoreDesk(id, module);
  const product = useLoad(() => loadProduct(module, id, productId), `${module}:${productId}`);
  const rules = useLoad(() => loadRules(module), module);
  const owner = !!store?.owner;
  const api = STORE_API[module];
  const list = STORE_KIND[module].deskProducts(id);

  if (stores.data && !can("store.products")) {
    return (
      <Empty title="Not open to you">
        <p>The owner hasn’t let you change products here.</p>
        <ButtonLink href={list} variant="secondary">
          Products
        </ButtonLink>
      </Empty>
    );
  }
  const error = product.error ?? rules.error;
  if (error && !(product.data && rules.data)) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
      return (
        <Empty title="Product not found">
          <p>It may have been deleted.</p>
          <ButtonLink href={list} variant="secondary">
            Products
          </ButtonLink>
        </Empty>
      );
    }
    return (
      <Failed
        error={error}
        onRetry={() => {
          if (product.error) product.reload();
          if (rules.error) rules.reload();
        }}
      />
    );
  }
  if (!product.data || !rules.data || !stores.data) return <Loading rows={6} />;
  const p = product.data;
  const r = rules.data;
  const onPhoto = owner
    ? async (file: Blob | null) => {
        product.setData(file ? await api.setProductPhoto(p.id, file) : await api.removeProductPhoto(p.id));
      }
    : undefined;
  const onDelete = owner
    ? async () => {
        await api.deleteProduct(p.id);
        router.replace(list);
      }
    : undefined;
  return (
    <div className={vendor.page}>
      <Back href={list}>Products</Back>
      <h1 className={vendor.title}>{p.title}</h1>
      {r.module === "grocery" ? (
        <GroceryProductForm
          product={p}
          rules={r.rules}
          canPhoto={owner}
          onSave={async (body, changedPacks) => {
            const { packs, ...words } = body;
            const patch: GroceryProductPatch = changedPacks ? { ...words, packs } : words;
            await deskUpdateGroceryProduct(p.id, patch);
            router.push(list);
          }}
          onPhoto={onPhoto}
          onDelete={onDelete}
        />
      ) : (
        <ProductForm
          product={p}
          rules={r.rules}
          canPhoto={owner}
          onSave={async (body, changedTable) => {
            const words: ProductPatch = { title: body.title, description: body.description, hsn: body.hsn, gstRateBps: body.gstRateBps, status: body.status };
            await deskUpdateProduct(p.id, changedTable ? body : words);
            router.push(list);
          }}
          onPhoto={onPhoto}
          onDelete={onDelete}
        />
      )}
    </div>
  );
}
