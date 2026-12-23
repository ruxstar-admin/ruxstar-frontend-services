import type { Metadata } from "next";
import { cache } from "react";
import { fetchPublicCommunity } from "@/lib/api/communities";

/** Shared by a tab's page and its metadata, so a visit makes one API call. */
export const loadCommunity = cache(fetchPublicCommunity);

/** "Clubs · IIT Hyderabad · Ruxstar" for a community's other tabs, which stay out of search. */
export async function tabMetadata(id: string, label: string): Promise<Metadata> {
  const community = await loadCommunity(id);
  return { title: community ? `${label} · ${community.name} · Ruxstar` : `${label} · Ruxstar`, robots: { index: false } };
}
