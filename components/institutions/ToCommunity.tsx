"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { getInstitution } from "@/lib/api/institutions";

/**
 * An old institution address: on to `path` under its college community, or to the institution's own page while it has
 * none. For institutions the server can't read signed out (waiting, turned down or on hold).
 */
export function ToCommunity({ id, path }: { id: string; path: string }) {
  const router = useRouter();
  const { data, error, reload } = useLoad(() => getInstitution(id), id);
  useEffect(() => {
    if (data) router.replace(data.communityId ? `/communities/${data.communityId}${path}` : `/institutions/${id}`);
  }, [data, id, path, router]);
  if (error) return <Failed error={error} onRetry={reload} />;
  return <Loading />;
}
