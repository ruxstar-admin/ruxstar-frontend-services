import type { IconName } from "@/components/ui";
import type { Business } from "@/lib/api/vendor";
import { couponBusinesses } from "@/lib/coupons";
import { STORE_KIND } from "@/lib/store";

export interface CreateOption {
  label: string;
  icon: IconName;
  /** Where the form opens, for each business it can be for. */
  targets: { id: string; name: string; href: string }[];
}

type Maker = Pick<Business, "id" | "name" | "module" | "suspension">;

/** What a vendor can add straight from the dashboard, and for which of their businesses. Same as the app. */
export function createOptions(businesses: Maker[]): CreateOption[] {
  const usable = businesses.filter((b) => !b.suspension);
  const each = (list: Maker[], href: (b: Maker) => string) => list.map((b) => ({ id: b.id, name: b.name, href: href(b) }));
  const options: CreateOption[] = [
    {
      label: "Add product",
      icon: "bag",
      targets: each(
        usable.filter((b) => b.module === "pod" || b.module === "shop" || b.module === "grocery"),
        (b) => (b.module === "shop" || b.module === "grocery" ? `${STORE_KIND[b.module].deskProducts(b.id)}/new` : `/vendor/businesses/${b.id}/products`),
      ),
    },
    { label: "Create event", icon: "calendar", targets: each(usable.filter((b) => b.module === "events"), (b) => `/vendor/businesses/${b.id}/events/new`) },
    { label: "New coupon", icon: "ticket", targets: couponBusinesses(usable).map((b) => ({ ...b, href: `/vendor/coupons/new?business=${b.id}` })) },
    { label: "New post", icon: "edit", targets: each(usable, (b) => `/vendor/posts?business=${b.id}`) },
  ];
  return options.filter((o) => o.targets.length > 0);
}
