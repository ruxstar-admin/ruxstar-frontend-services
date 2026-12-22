"use client";

import { useLoad } from "@/components/vendor/use-load";
import { deskGyms, type DeskGym } from "@/lib/api/gym";
import { vendorGymHref, type GymPermission } from "@/lib/gym";

/** The gyms you can run, and what you may do at `id`. The owner may do everything. */
export function useGymDesk(id?: string) {
  const gyms = useLoad(() => deskGyms(), "gym-desk");
  const gym: DeskGym | null = id ? (gyms.data?.find((g) => g.id === id) ?? null) : null;
  const can = (permission: GymPermission) => !!gym && (gym.owner || gym.permissions.includes(permission));
  return { gyms, gym, can };
}

export const deskBack = (gym: DeskGym | null, id: string) => (gym?.owner ? { href: vendorGymHref(id), label: "Gym" } : { href: "/desk/gym", label: "Gyms" });
