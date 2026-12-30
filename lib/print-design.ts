import { API_URL, ApiError, api, unwrap, type ApiErrorBody } from "./api/client";
import { signedIn } from "./api/account";
import type { PrintFile } from "./api/orders";
import type { paths } from "./api/schema";

// Choosing colour for each page of a document and designing a book. The link's token stands in for sign-in,
// so the same page works inside the website's checkout and in the browser the app opens.

type Json<P extends "/v1/pod/designs/{fileId}"> = paths[P]["get"]["responses"][200]["content"]["application/json"]["data"];
export type DesignPage = Json<"/v1/pod/designs/{fileId}">;
export type PrintDesign = NonNullable<DesignPage["design"]>;
export type DesignBody = paths["/v1/pod/designs/{fileId}"]["put"]["requestBody"]["content"]["application/json"];
export type Book = NonNullable<PrintDesign["book"]>;
export type BookText = NonNullable<Book["cover"]["title"]>;
export type Colour = "bw" | "color";
export interface DesignToken {
  exp: number;
  t: string;
}

export const designLink = async (fileId: string) =>
  (await signedIn(() => unwrap(api.POST("/v1/pod/files/{fileId}/design-link", { params: { path: { fileId } } })))).data;
export const getDesign = async (fileId: string, query: DesignToken) =>
  (await unwrap(api.GET("/v1/pod/designs/{fileId}", { params: { path: { fileId }, query } }))).data;
export const saveDesign = async (fileId: string, query: DesignToken, body: DesignBody) =>
  (await unwrap(api.PUT("/v1/pod/designs/{fileId}", { params: { path: { fileId }, query }, body }))).data;

export async function uploadArtwork(fileId: string, { exp, t }: DesignToken, file: File): Promise<PrintFile> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/v1/pod/designs/${fileId}/artwork?${new URLSearchParams({ exp: String(exp), t })}`, {
      method: "POST",
      headers: { "X-Client": "web", "Content-Type": file.type || "application/octet-stream", "X-File-Name": encodeURIComponent(file.name) },
      body: file,
    });
  } catch {
    throw new ApiError(0, "NETWORK", "The upload stopped. Check your connection and try again.");
  }
  const body = (await response.json().catch(() => null)) as { data?: PrintFile; error?: ApiErrorBody } | null;
  if (response.ok && body?.data) return body.data;
  if (body?.error) throw new ApiError(response.status, body.error.code, body.error.message, body.error.details);
  throw new ApiError(response.status, "INTERNAL", "Something went wrong on our side.");
}

/** "1-3, 5" as page numbers in order. Check it with `pickedPages` first; a part that can't be read is left out. */
export function pagesOf(range: string, total: number): number[] {
  const picked = new Set<number>();
  for (const part of range.split(",")) {
    const match = /^\s*(\d{1,5})(?:\s*[-–]\s*(\d{1,5}))?\s*$/.exec(part);
    if (!match) continue;
    for (let n = Math.max(1, Number(match[1])); n <= Math.min(total, Number(match[2] ?? match[1])); n++) picked.add(n);
  }
  return [...picked].sort((a, b) => a - b);
}

/** [1, 2, 3, 5] → "1-3, 5" */
export function rangeOf(pages: number[]): string {
  const runs: [number, number][] = [];
  for (const n of pages) {
    const last = runs[runs.length - 1];
    if (last && last[1] === n - 1) last[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(", ");
}

export const SPINE_BINDING = "Soft cover";
export const SPINE_MIN_MM = 4;
/** The same as the API: 0.1 mm a sheet. */
export const spineWidth = (pages: number, doubleSided: boolean) => Math.round(Math.ceil(pages / (doubleSided ? 2 : 1)) * 0.1 * 10) / 10;

/** An inside page of the finished document: a PDF page, or the cover design when `page` is null. */
export interface InsidePage {
  page: number | null;
  colour: boolean;
}

/** The inside pages in print order, the same as the API makes them. */
export function insidePages(kept: number[], colour: (page: number) => boolean, book: Pick<Book, "cover" | "keepCoverPage" | "first"> | null): InsidePage[] {
  if (!book) return kept.map((page) => ({ page, colour: colour(page) }));
  const own: InsidePage[] = kept.filter((n) => book.cover.source !== "page" || book.keepCoverPage || n !== book.cover.page).map((page) => ({ page, colour: colour(page) }));
  if (book.first.use === "pdf") return own;
  return [{ page: null, colour: book.first.colour === "color" }, ...(book.first.use === "replace" ? own.slice(1) : own)];
}

export const colourName = (colour: boolean) => (colour ? "Colour" : "B&W");

/** "Smart Print · 3 colour, 3 B&W · cover and spine" */
export function designLine(design: PrintDesign): string {
  const inside = design.files.filter((f) => !f.cover);
  const pages = inside.reduce((sum, f) => sum + f.pages, 0);
  const colour = inside.reduce((sum, f) => sum + (f.colourPages ? pagesOf(f.colourPages, f.pages).length : 0), 0);
  const cover = design.files.find((f) => f.cover)?.cover;
  return [
    colour === pages ? `${pages} in colour` : colour ? `${colour} in colour, ${pages - colour} in black & white` : `${pages} in black & white`,
    ...(cover ? [cover.spine ? "with a cover and spine text" : "with a cover"] : []),
  ].join(", ");
}

/** What the shop has to know about a file: which pages in which colour, or how to make the cover. */
export function printLines(file: PrintFile): string[] {
  if (file.cover) {
    const { colour, binding, doubleSided, first, spine } = file.cover;
    return [
      `Outer cover: ${colour === "color" ? "colour" : "black & white"}`,
      `${binding}, ${doubleSided ? "double-sided" : "single-sided"}`,
      first === "pdf" ? "First inside page: page 1 of the document" : "First inside page: the cover design, already in the inside pages file",
      spine ? `Spine text: "${spine.text}", reading ${spine.direction === "down" ? "top to bottom" : "bottom to top"}, about ${spine.widthMm} mm wide` : "Spine: leave it blank",
    ];
  }
  if (file.colourPages === undefined) return [];
  const colour = pagesOf(file.colourPages, file.pages);
  const bw = Array.from({ length: file.pages }, (_, i) => i + 1).filter((n) => !colour.includes(n));
  return [...(colour.length ? [`Colour (${colour.length}): ${rangeOf(colour)}`] : []), ...(bw.length ? [`Black & white (${bw.length}): ${rangeOf(bw)}`] : [])];
}
