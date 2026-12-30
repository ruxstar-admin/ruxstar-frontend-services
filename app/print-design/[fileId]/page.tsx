import type { Metadata } from "next";
import { DesignScreen } from "./screen";

type Props = { params: Promise<{ fileId: string }>; searchParams: Promise<Record<string, string | undefined>> };

export const metadata: Metadata = { title: "Pages and colours · Ruxstar", robots: { index: false }, referrer: "no-referrer" };

/** Opened by the app in its own browser, with a signed link. The website shows the same thing inside the order page. */
export default async function PrintDesignPage({ params, searchParams }: Props) {
  const { fileId } = await params;
  const q = await searchParams;
  return (
    <DesignScreen
      fileId={fileId}
      token={{ exp: Number(q.exp) || 0, t: q.t ?? "" }}
      choices={{
        shopId: q.shop ?? "",
        paperSize: q.paper,
        binding: q.binding,
        doubleSided: q.sides === "2",
        copies: Math.max(1, Math.trunc(Number(q.copies)) || 1),
        pageRange: q.pages,
      }}
    />
  );
}
