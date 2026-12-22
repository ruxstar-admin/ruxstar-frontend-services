import Link from "next/link";
import { Icon } from "@/components/ui";
import { GroundPhoto } from "@/components/turf/GroundCard";
import type { GymCard as Card } from "@/lib/api/gym";
import { gymHref, priceFromText } from "@/lib/gym";
import shop from "@/components/shop/shop.module.css";
import events from "@/components/events/events.module.css";

/** A gym on Discover: the cover, then its name, a few facilities, where (and how far, near me), and the lowest monthly price. */
export function GymCard({ gym, eager, index }: { gym: Card; eager?: boolean; index: number }) {
  const facilities = gym.facilities.slice(0, 3).map((f) => f.name);
  return (
    <Link href={gymHref(gym.id)} className={shop.card} style={{ animationDelay: `${Math.min(index, 8) * 30}ms` }}>
      <GroundPhoto photo={gym.photo} name={gym.name} eager={eager} />
      <div className={shop.cardBody}>
        <span className={events.cardTitle}>{gym.name}</span>
        <span className={shop.meta}>{[gym.womenOnly ? "Women only" : null, ...facilities].filter(Boolean).join(" · ") || gym.business.name}</span>
        <span className={events.cardFacts}>
          <span>
            <Icon name="map-pin" size={14} />
            {gym.distanceKm !== null ? `${gym.distanceKm < 1 ? "Under 1" : gym.distanceKm.toFixed(1)} km · ${gym.city}` : gym.city}
          </span>
          <span className={events.cardPrice}>{priceFromText(gym)}</span>
        </span>
      </div>
    </Link>
  );
}
