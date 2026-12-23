import { notFound } from "next/navigation";
import { cache } from "react";
import { fetchPublicCommunity } from "@/lib/api/communities";

/** The institution behind a college community. Only colleges have a Manage section. */
export const institutionOf = cache(async (communityId: string) => {
  const community = await fetchPublicCommunity(communityId);
  if (!community?.institutionId || community.kind !== "college") notFound();
  return community.institutionId;
});