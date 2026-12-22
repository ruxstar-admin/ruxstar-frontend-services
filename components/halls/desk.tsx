"use client";

import { useLoad } from "@/components/vendor/use-load";
import { deskVenues, type DeskVenue } from "@/lib/api/halls";
import { vendorVenueHref, type HallsPermission } from "@/lib/halls";

/** The venues you can run, and what you may do at `id`. The owner may do everything. */
export function useHallsDesk(id?: string) {
  const venues = useLoad(() => deskVenues(), "halls-desk");
  const venue: DeskVenue | null = id ? (venues.data?.find((v) => v.id === id) ?? null) : null;
  const can = (permission: HallsPermission) => !!venue && (venue.owner || venue.permissions.includes(permission));
  return { venues, venue, can };
}

export const deskBack = (venue: DeskVenue | null, id: string) => (venue?.owner ? { href: vendorVenueHref(id), label: "Venue" } : { href: "/desk/halls", label: "Venues" });
