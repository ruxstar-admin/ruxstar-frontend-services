import type { StatementLine } from "@/lib/api/vendor";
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
