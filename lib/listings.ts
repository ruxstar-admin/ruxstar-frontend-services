import { money } from "@/lib/api/shops";
import type { Offer, OfferAction, Post } from "@/lib/api/social";

type Business = NonNullable<Post["business"]>;

/** Each kind of business's public page, and what its button says. Events open from the post's own event. */
const PAGES: Record<Exclude<Business["module"], "events">, { path: string; action: string }> = {
  pod: { path: "/b", action: "View shop" },
  shop: { path: "/shops", action: "Shop now" },
  grocery: { path: "/grocery", action: "Shop now" },
  coaching: { path: "/courses", action: "View course" },
  stays: { path: "/stays", action: "View rooms" },
  turf: { path: "/grounds", action: "Book a slot" },
  gigs: { path: "/gigs", action: "View gig" },
  salon: { path: "/salons", action: "Book" },
  clinic: { path: "/clinics", action: "Book" },
  halls: { path: "/halls", action: "View hall" },
  gym: { path: "/gyms", action: "View gym" },
};

/** What the button of a tagged item says. Same words as the app. */
export const OFFER_ACTION: Record<OfferAction, string> = {
  buy: "Buy now",
  cart: "Add to cart",
  customize: "Customize & print",
  enroll: "Enroll now",
  demo: "Book a demo",
  rooms: "View rooms",
  slot: "Book a slot",
  hire: "Hire now",
  book: "Book appointment",
  dates: "Check dates",
  join: "Join now",
};

/** "From ₹500 a month", or null without a price. */
export function offerPrice(offer: Pick<Offer, "price" | "per">): string | null {
  if (offer.price === null) return null;
  return `From ${money(offer.price)}${offer.per ? ` a ${offer.per}` : ""}`;
}

/** Where a tagged item's own button goes. Buying and adding to the cart happen on the post itself. */
export function offerHref(module: Business["module"], offer: Pick<Offer, "id" | "page">, action?: OfferAction): string {
  if (module === "shop") return `/products/${offer.id}`;
  if (module === "grocery") return `/grocery/products/${offer.id}`;
  if (module === "pod") return `/b/${offer.page}/order?product=${encodeURIComponent(offer.id)}`;
  if (module === "events") return `/events/${offer.page}`;
  const page = `${PAGES[module].path}/${offer.page}`;
  if (action === "demo") return `${page}/demo`;
  if (action === "book") return `${page}/book?services=${offer.id}`;
  return page;
}

/** The business's own public page with its button, or null while it is closed. */
export function listingOf(business: Business) {
  if (!business.listing || business.module === "events") return null;
  const { path, action } = PAGES[business.module];
  return { href: `${path}/${business.listing}`, action };
}
