import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** A list's status filter, kept in the address so a dashboard number can open it and refresh and back keep it. */
export function useStatusParam<T extends string>(options: readonly { value: T | "all" }[]): [T | "all", (next: T | "all") => void] {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const asked = params.get("status");
  const status = options.find((o) => o.value === asked)?.value ?? "all";
  const setStatus = (next: T | "all") => {
    const query = new URLSearchParams(params);
    if (next === "all") query.delete("status");
    else query.set("status", next);
    router.replace(query.size ? `${pathname}?${query}` : pathname, { scroll: false });
  };
  return [status, setStatus];
}
