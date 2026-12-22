import Link from "next/link";
import { Icon } from "@/components/ui";
import { GroundPhoto } from "@/components/turf/GroundCard";
import type { VenueCard as Card } from "@/lib/api/halls";
import { plural, priceFromText, venueHref } from "@/lib/halls";
import shop from "@/components/shop/shop.module.css";
import events from "@/components/events/events.module.css";

/** A venue on Discover: the cover, then its name, halls and capacity, where, and the lowest session price. */
export function VenueCard({ venue, eager, index }: { venue: Card; eager?: boolean; index: number }) {
  return (
    <Link href={venueHref(venue.id)} className={shop.card} style={{ animationDelay: `${Math.min(index, 8) * 30}ms` }}>
      <GroundPhoto photo={venue.photo} name={venue.name} eager={eager} dimmed={venue.halls === 0} />
      <div className={shop.cardBody}>
        <span className={events.cardTitle}>{venue.name}</span>
        <span className={shop.meta}>{[plural(venue.halls, "hall"), venue.capacity ? `up to ${plural(venue.capacity, "guest")}` : null].filter(Boolean).join(" · ")}</span>
        <span className={events.cardFacts}>
          <span>
            <Icon name="map-pin" size={14} />
            {venue.city}
          </span>
          <span className={events.cardPrice}>{priceFromText(venue.priceFrom)}</span>
        </span>
      </div>
    </Link>
  );
}
