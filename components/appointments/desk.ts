"use client";

import { useLoad } from "@/components/vendor/use-load";
import { deskPlaces, type ApptModule, type DeskPlace } from "@/lib/api/appointments";
import { capital, vendorPlaceHref, WORDS, type ApptAction } from "@/lib/appointments";

/** The salons or clinics you can run, and what you may do at `id`. The owner may do everything. */
export function useApptDesk(module: ApptModule, id?: string) {
  const places = useLoad(() => deskPlaces(module), `desk:${module}`);
  const place: DeskPlace | null = id ? (places.data?.find((p) => p.id === id) ?? null) : null;
  const can = (action: ApptAction) => !!place && (place.owner || place.permissions.includes(`${module}.${action}`));
  return { places, place, can };
}

export const deskBack = (module: ApptModule, place: DeskPlace | null, id: string) =>
  place?.owner ? { href: vendorPlaceHref(module, id), label: capital(WORDS[module].place) } : { href: `/desk/${module}`, label: capital(WORDS[module].places) };
