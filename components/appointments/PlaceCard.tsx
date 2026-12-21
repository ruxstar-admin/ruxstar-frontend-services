import Link from "next/link";
import { Icon } from "@/components/ui";
import { GroundPhoto } from "@/components/turf/GroundCard";
import type { PlaceCard as Card } from "@/lib/api/appointments";
import { AUDIENCE_LABEL, categoriesText, placeHref, priceFromText, WORDS } from "@/lib/appointments";
import shop from "@/components/shop/shop.module.css";
import events from "@/components/events/events.module.css";

/** A salon or clinic on Discover: the cover, then its name, who it's for, what it does, where, and the lowest price. Same as the app. */
export function PlaceCard({ place, eager, index }: { place: Card; eager?: boolean; index: number }) {
  const words = WORDS[place.module];
  return (
    <Link href={placeHref(place.module, place.id)} className={shop.card} style={{ animationDelay: `${Math.min(index, 8) * 30}ms` }}>
      <GroundPhoto photo={place.photo} name={place.name} eager={eager} dimmed={place.services === 0} />
      <div className={shop.cardBody}>
        <span className={events.cardTitle}>{place.name}</span>
        <span className={shop.meta}>
          {[
            place.audience ? AUDIENCE_LABEL[place.audience] : null,
            categoriesText(place.categories),
            `${place.staff} ${place.staff === 1 ? words.staff : words.staffs}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <span className={events.cardFacts}>
          <span>
            <Icon name="map-pin" size={14} />
            {place.city}
          </span>
          <span className={events.cardPrice}>{priceFromText(place.priceFrom)}</span>
        </span>
      </div>
    </Link>
  );
}
