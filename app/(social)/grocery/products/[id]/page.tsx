import type { Metadata } from "next";
import { cache } from "react";
import { money } from "@/lib/api/shops";
import { STORE_API } from "@/lib/api/store";
import { ProductScreen } from "../../../products/[id]/screen";

type Props = { params: Promise<{ id: string }> };

/** The product is the same for everyone, so the page is cached; signed in, it is fetched again for live stock. */
export const revalidate = 60;

export async function generateStaticParams(): Promise<{ id: string }[]> {
  return [];
}

const FIRST_REVIEWS = 5;

const load = cache(STORE_API.grocery.fetchPublicProduct);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await load((await params).id);
  if (!product) return { title: "Grocery · Ruxstar", robots: { index: false } };
  const title = `${product.title} · ${product.business.name} · Ruxstar`;
  const description = `${money(product.priceFrom)}${product.mrpFrom && product.mrpFrom > product.priceFrom ? ` (MRP ${money(product.mrpFrom)})` : ""} at ${product.business.name}, ${product.city}. ${product.inStock ? "In stock" : "Sold out"}. ${product.returnRule}`;
  const images = product.photo ? [{ url: product.photo.url, width: product.photo.width, height: product.photo.height, alt: product.title }] : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/grocery/products/${product.id}` },
    openGraph: { type: "website", siteName: "Ruxstar", url: `/grocery/products/${product.id}`, title, description, images },
    twitter: { card: product.photo ? "summary_large_image" : "summary", title, description },
  };
}

/** A grocery product: the local shops' product page, with its packs and whether it's fresh. */
export default async function GroceryProductPage({ params }: Props) {
  const { id } = await params;
  const [product, reviews] = await Promise.all([load(id), STORE_API.grocery.fetchProductReviews(id, FIRST_REVIEWS)]);
  return <ProductScreen id={id} initial={product} reviews={product ? reviews : null} module="grocery" />;
}
