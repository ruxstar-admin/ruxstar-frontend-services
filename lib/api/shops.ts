import { forgetOnSessionChange, isSignedOut, signedIn } from "./account";
import { api, unwrap } from "./client";
import type { paths } from "./schema";
import type { Page } from "./social";

type ShopQuery = NonNullable<paths["/v1/pod/shops"]["get"]["parameters"]["query"]>;
type Catalog = paths["/v1/vendor/catalog"]["get"]["responses"][200]["content"]["application/json"]["data"];

export type Shop = paths["/v1/pod/shops/{id}"]["get"]["responses"][200]["content"]["application/json"]["data"];
export type ShopCard = paths["/v1/pod/shops"]["get"]["responses"][200]["content"]["application/json"]["data"][number];
export type ShopProduct = Shop["catalog"][number];
export type ShopPhoto = NonNullable<ShopCard["cover"]>;
export type PodProduct = NonNullable<ShopQuery["product"]>;
export type ShopFilters = Pick<ShopQuery, "q" | "product" | "city">;

export const shops = async (filters: ShopFilters, cursor?: string): Promise<Page<ShopCard>> => {
  const envelope = await signedIn(() => unwrap(api.GET("/v1/pod/shops", { params: { query: { ...filters, cursor } } })));
  return { items: envelope.data, nextCursor: envelope.meta.nextCursor ?? null };
};

export const getShop = async (id: string) => (await signedIn(() => unwrap(api.GET("/v1/pod/shops/{id}", { params: { path: { id } } })))).data;

/** The nearest open shop that prints it, and about how far it is by road; null when none is near. */
export const nearestShop = async (product: PodProduct, at: { lat: number; lng: number }) =>
  (await signedIn(() => unwrap(api.GET("/v1/pod/shops/nearest", { params: { query: { product, ...at } } })))).data;

export type Category = Catalog["categories"][number];
export type BusinessModule = Category["module"];

/** Short names for the Discover chips; the catalog has the full category names. Same as the app. */
export const MODULE_LABEL: Record<BusinessModule, string> = {
  pod: "Print on demand",
  events: "Events",
  coaching: "Coaching",
  stays: "Stays",
  turf: "Sports & turf",
  shop: "Local shops",
  gigs: "Freelancers",
  salon: "Salons & spas",
  clinic: "Hospitals & clinics",
  halls: "Function halls",
  gym: "Gyms",
  grocery: "Groceries",
};

/** The modules open to this person only because they test them or are Ruxstar staff: switched off for everyone else. */
export const betaModules = (categories: readonly Pick<Category, "module" | "live" | "beta">[]): ReadonlySet<BusinessModule> =>
  new Set(categories.filter((c) => c.live && c.beta).map((c) => c.module));

/** For places that only show text, such as a dropdown option; elsewhere a "Beta" tag sits beside the name. */
export const betaLabel = (label: string, beta: boolean) => (beta ? `${label} · Beta` : label);

type DiscoverCatalog = Pick<Catalog, "categories" | "podProducts"> & { guest: boolean };

let catalog: Promise<DiscoverCatalog> | null = null;

/** Modules whose lists the API serves signed out. Print shops need an account to see. */
export const GUEST_MODULES: readonly BusinessModule[] = ["events", "coaching", "turf", "stays", "shop", "grocery", "gigs", "salon", "clinic", "halls", "gym"];

/** The catalog needs an account, so signed-out visitors get every module as open; lists with nothing in them stay hidden. */
const guestCatalog = (): DiscoverCatalog => ({
  guest: true,
  podProducts: [],
  categories: (["pod", ...GUEST_MODULES] as const).map((module) => ({
    module,
    label: MODULE_LABEL[module],
    description: "",
    live: true,
    beta: false,
    signupsOpen: false,
    gstinRequired: false,
    types: [],
  })),
});

/** Whose catalog is kept: `undefined` until the caller knows who is signed in. */
let catalogFor: string | null | undefined;
forgetOnSessionChange(() => {
  catalog = null;
});

/**
 * The categories and what print shops can make, for the Discover filters. Fetched once per person per visit: testers
 * and staff see switched-off modules with `beta` set, so a copy fetched for someone else, or signed out, isn't reused.
 * Pass the signed-in person's id once known, or null when signed out.
 */
export function discoverCatalog(who?: string | null) {
  if (catalog && who !== undefined && catalogFor !== undefined && catalogFor !== who) catalog = null;
  if (catalog && who !== undefined) catalogFor = who;
  if (!catalog) catalogFor = who;
  catalog ??= signedIn(() => unwrap(api.GET("/v1/vendor/catalog")))
    .then((r) => ({ categories: r.data.categories.filter((c) => c.module in MODULE_LABEL), podProducts: r.data.podProducts, guest: false }))
    .catch((err) => {
      catalog = null;
      if (isSignedOut(err)) return guestCatalog();
      throw err;
    });
  return catalog;
}

export const money = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
/** "From ₹2/page", or null while a shop has no price a customer can pay. */
export const fromLine = (shop: Pick<ShopCard, "fromPrice" | "fromUnit">) =>
  shop.fromPrice == null ? null : `From ${money(shop.fromPrice)}/${shop.fromUnit === "page" ? "page" : "unit"}`;

/** Products under their headings, both in the order the shop has them. An API from before groups gives one list with no heading. */
export function byGroup<T extends { group?: string }>(products: readonly T[]) {
  const headings = [...new Set(products.map((p) => p.group ?? ""))];
  return headings.map((heading) => ({ heading, products: products.filter((p) => (p.group ?? "") === heading) }));
}

/** "4-1, Main Road, Madhapur, Hyderabad 500081" */
export const pickupLine = (at: { line: string; landmark?: string | null; city: string; pincode: string }) =>
  [at.line, at.landmark, `${at.city} ${at.pincode}`].filter(Boolean).join(", ");

export const readyLine = (days: number) => (days <= 1 ? "Ready in 1 day" : `Ready in ${days} days`);

export const placeLine = (shop: Pick<ShopCard, "area" | "city">) => [shop.area, shop.city].filter(Boolean).join(", ");

const titleCase = (text: string) => text.replace(/\b\p{L}/gu, (c) => c.toUpperCase());

export function deliveryLine(shop: Pick<ShopCard, "deliversEverywhere" | "city"> & { cities?: string[] }) {
  if (shop.deliversEverywhere) return "Delivers everywhere";
  if (!shop.cities?.length) return `Delivers in ${shop.city}`;
  return `Delivers to ${shop.cities.map(titleCase).join(", ")}`;
}

export function productPrice(product: ShopProduct) {
  if (product.pricing === "per_page") {
    const parts = [product.bw ? `B/W ${money(product.bw)}` : null, product.color ? `Colour ${money(product.color)}` : null].filter(Boolean);
    return `${parts.join(" · ")} a page`;
  }
  return product.basePrice ? `${money(product.basePrice)} each` : "";
}

/** Every size of a shop photo for `srcSet`. */
export const shopSrcSet = (photo: ShopPhoto) => [...photo.smaller, photo].map((p) => `${p.url} ${p.width}w`).join(", ");

const COVER_COLOURS: readonly [string, string][] = [
  ["#7C3AED", "#32B2FA"],
  ["#B45CF2", "#FF6B8B"],
  ["#0EA5E9", "#22C55E"],
  ["#F59E0B", "#EF4444"],
  ["#6366F1", "#B45CF2"],
];

/** The same colours the app picks for a shop with no photo. */
export function coverGradient(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const [from, to] = COVER_COLOURS[hash % COVER_COLOURS.length];
  return `linear-gradient(135deg, ${from}, ${to})`;
}

export const initialOf = (name: string) => name.trim().charAt(0).toUpperCase() || "R";

export const OPTION_LABELS: Record<string, string> = {
  size: "Size",
  material: "Material",
  printType: "Print type",
  color: "Colour",
  sides: "Sides",
  paperSize: "Paper size",
  binding: "Binding",
  doubleSided: "Double-sided",
};
