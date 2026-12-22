import type { Metadata } from "next";
import { cache } from "react";
import { STORE_API, fetchPublicGroceryStore } from "@/lib/api/store";
import { methodsLine, storeTypeLabel } from "@/lib/store";
import { StoreScreen } from "../../shops/[id]/screen";

type Props = { params: Promise<{ id: string }> };

/** The store and its first products are the same for everyone, so the page is cached; the cart lives in the browser. */
export const revalidate = 60;

/** None at build time: each store page is made on its first visit, then cached for `revalidate` seconds. */
export async function generateStaticParams(): Promise<{ id: string }[]> {
  return [];
}

/** Products that arrive with the page; "Show more" loads the rest in the browser. */
const FIRST_PRODUCTS = 24;

/** Shared by the page and its metadata, so a visit makes one API call. */
const load = cache(fetchPublicGroceryStore);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const store = await load((await params).id);
  if (!store) return { title: "Grocery store · Ruxstar", robots: { index: false } };
  const title = `${store.name} · Ruxstar`;
  const where = [store.area, store.city].filter(Boolean).join(", ");
  const description = `${storeTypeLabel(store.type)} in ${where}. Groceries: ${methodsLine(store.setup).toLowerCase()}. ${store.returnRule}`;
  const photo = store.photos[0];
  const images = photo ? [{ url: photo.url, width: photo.width, height: photo.height, alt: store.name }] : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/grocery/${store.id}` },
    openGraph: { type: "website", siteName: "Ruxstar", url: `/grocery/${store.id}`, title, description, images },
    twitter: { card: photo ? "summary_large_image" : "summary", title, description },
  };
}

/** A grocery store: the local shops' page with its hours, delivery windows and aisles. */
export default async function GroceryStorePage({ params }: Props) {
  const { id } = await params;
  const [store, products] = await Promise.all([load(id), STORE_API.grocery.fetchPublicProducts(id, FIRST_PRODUCTS)]);
  return <StoreScreen id={id} initial={store} products={store ? products : null} module="grocery" />;
}
