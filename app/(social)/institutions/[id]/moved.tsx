import { redirect } from "next/navigation";
import { ToCommunity } from "@/components/institutions/ToCommunity";
import { fetchPublicInstitution } from "@/lib/api/institutions";

/** Institution pages live in its college community now. Verified ones move on here; the rest after a signed-in read. */
export async function movedTo(id: string, path: string) {
  const institution = await fetchPublicInstitution(id);
  if (institution?.communityId) redirect(`/communities/${institution.communityId}${path}`);
  return <ToCommunity key={id} id={id} path={path} />;
}
