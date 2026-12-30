import type { Business, StatementLine } from "@/lib/api/vendor";
import { STORE_KIND } from "@/lib/store";

/** Where a vendor opens one of their orders or bookings, by what was sold. Events and coaching open the list it is on. Same as the app. */
export function vendorOrderHref(module: StatementLine["module"], id: string, listingId?: string | null): string {
  switch (module) {
    case "shop":
    case "grocery":
      return STORE_KIND[module].deskOrder(id);
    case "gigs":
      return `/freelance/orders/${id}`;
    case "salon":
    case "clinic":
      return `/desk/${module}/bookings/${id}`;
    case "halls":
      return `/desk/halls/bookings/${id}`;
    case "gym":
      return `/desk/gym/members/${id}`;
    case "stays":
      return `/beds/reservations/${id}`;
    case "turf":
      return `/board/bookings/${id}`;
    case "events":
      return listingId ? `/vendor/events/${listingId}/bookings` : "/vendor/businesses";
    case "coaching":
      return listingId ? `/vendor/courses/${listingId}/students` : "/vendor/businesses";
    default:
      return `/vendor/orders/${id}`;
  }
}

/** Businesses whose sales are orders; the rest take bookings. */
export const SELLS: ReadonlySet<string> = new Set(["pod", "shop", "grocery"]);

type Listed = Pick<Business, "id" | "module" | "status" | "suspension">;
export interface BusinessLink {
  label: string;
  href: string;
}

/** The two things a vendor opens most for a business: what it sells, and its orders or bookings. On hold, only the orders. Same as the app. */
export function businessLinks({ id, module, suspension }: Pick<Listed, "id" | "module" | "suspension">): BusinessLink[] {
  const home = `/vendor/businesses/${id}`;
  const [sells, orders] = ((): [BusinessLink, BusinessLink] => {
    switch (module) {
      case "shop":
      case "grocery":
        return [{ label: "Products", href: STORE_KIND[module].deskProducts(id) }, { label: "Orders", href: STORE_KIND[module].deskStore(id) }];
      case "events":
        return [{ label: "Events", href: `${home}/events` }, { label: "Scan tickets", href: "/gate" }];
      case "coaching":
        return [{ label: "Courses", href: `${home}/courses` }, { label: "Classes", href: "/teach" }];
      case "turf":
        return [{ label: "Grounds", href: `${home}/grounds` }, { label: "Bookings", href: "/board" }];
      case "stays":
        return [{ label: "Rooms", href: `${home}/properties` }, { label: "Bed map", href: "/beds" }];
      case "salon":
      case "clinic":
        return [{ label: "Services", href: `${home}/places` }, { label: "Bookings", href: `/desk/${module}` }];
      case "halls":
        return [{ label: "Halls", href: `${home}/venues` }, { label: "Bookings", href: "/desk/halls" }];
      case "gym":
        return [{ label: "Plans", href: `${home}/gyms` }, { label: "Members", href: "/desk/gym" }];
      case "gigs":
        return [{ label: "Gigs", href: "/freelance" }, { label: "Orders", href: "/freelance/orders" }];
      default:
        return [{ label: "Products", href: `${home}/products` }, { label: "Orders", href: "/vendor/orders" }];
    }
  })();
  return suspension ? [orders] : [sells, orders];
}

/** The rest, under More. */
export function moreBusinessLinks({ id, module, status, suspension }: Pick<Listed, "id" | "module" | "status" | "suspension">): BusinessLink[] {
  const home = `/vendor/businesses/${id}`;
  return [
    ...(module === "pod" && !suspension ? [{ label: "Prices", href: `${home}/prices` }] : []),
    ...(module !== "gigs" && !suspension ? [{ label: "Team", href: `${home}/team` }] : []),
    ...(module !== "gigs" && status === "live" ? [{ label: "Reviews", href: `${home}/reviews` }] : []),
    { label: "GST invoices", href: `/vendor/invoices?business=${id}` },
    { label: "Activity", href: `${home}/activity` },
  ];
}
