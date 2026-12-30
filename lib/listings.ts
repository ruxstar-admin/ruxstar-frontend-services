import type { Post } from "@/lib/api/social";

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

/** The business's own public page with its button, or null while it is closed. */
export function listingOf(business: Business) {
  if (!business.listing || business.module === "events") return null;
  const { path, action } = PAGES[business.module];
  return { href: `${path}/${business.listing}`, action };
}
