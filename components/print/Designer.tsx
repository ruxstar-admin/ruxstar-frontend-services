"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Icon, Input, Skeleton, Switch } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { pickedPages, priceLines, quoteOrder, type Quote } from "@/lib/api/orders";
import { getShop, money, type ShopProduct } from "@/lib/api/shops";
import {
  colourName,
  getDesign,
  insidePages,
  pagesOf,
  rangeOf,
  saveDesign,
  SPINE_BINDING,
  SPINE_MIN_MM,
  spineWidth,
  uploadArtwork,
  type Book,
  type BookText,
  type Colour,
  type DesignPage,
  type DesignToken,
  type InsidePage,
  type PrintDesign,
} from "@/lib/print-design";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";
import { drawPage, hasColour, openPdf, pictureOf } from "./pdf";
import styles from "./print.module.css";

export interface PrintChoices {
  shopId: string;
  paperSize?: string;
  binding?: string;
  doubleSided?: boolean;
  copies: number;
  pageRange?: string;
}
type Mode = PrintDesign["mode"];
type Show = "all" | "color" | "bw";
interface Sheet {
  picture: string;
  colour: boolean;
}

const THUMB = 200;
const LARGE = 1000;

function Chips<K extends string>({ label, options, value, onChange }: { label: string; options: { key: K; label: string }[]; value: K; onChange: (key: K) => void }) {
  return (
    <div className={shop.chips} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} type="button" className={shop.subChip} aria-pressed={o.key === value} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Text on the cover, placed as the print file places it. */
function CoverText({ text, ratio }: { text: BookText | undefined; ratio: number }) {
  if (!text?.text.trim()) return null;
  return (
    <span className={styles.coverText} style={{ top: `${text.top * 100}%`, textAlign: text.align, fontSize: `${text.size * ratio}cqw` }}>
      {text.text}
    </span>
  );
}

function CoverView({ picture, cover, ratio, grey }: { picture: string | null; cover: Book["cover"]; ratio: number; grey: boolean }) {
  return (
    <span className={styles.cover} data-grey={grey || undefined}>
      {cover.source === "template" ? <span className={styles.template} /> : picture ? <img src={picture} alt="" /> : <span className={styles.missing}>No picture yet</span>}
      <CoverText text={cover.college} ratio={ratio} />
      <CoverText text={cover.title} ratio={ratio} />
    </span>
  );
}

function TextFields({ label, value, onChange }: { label: string; value: BookText; onChange: (next: BookText) => void }) {
  return (
    <div className={order.section}>
      <Input label={label} value={value.text} maxLength={120} placeholder="Optional" onChange={(e) => onChange({ ...value, text: e.target.value })} />
      {value.text.trim() && (
        <div className={styles.controls}>
          <Chips
            label={`${label} alignment`}
            value={value.align}
            onChange={(align) => onChange({ ...value, align })}
            options={[
              { key: "left", label: "Left" },
              { key: "center", label: "Centre" },
              { key: "right", label: "Right" },
            ]}
          />
          <label className={styles.slider}>
            Position
            <input type="range" min={2} max={92} value={Math.round(value.top * 100)} onChange={(e) => onChange({ ...value, top: Number(e.target.value) / 100 })} />
          </label>
          <label className={styles.slider}>
            {`Size ${value.size}`}
            <input type="range" min={8} max={72} value={value.size} onChange={(e) => onChange({ ...value, size: Number(e.target.value) })} />
          </label>
        </div>
      )}
    </div>
  );
}

const bookFrom = (choices: PrintChoices): Book => ({
  cover: {
    source: "page",
    page: 1,
    colour: "color",
    college: { text: "", align: "center", top: 0.08, size: 20 },
    title: { text: "", align: "center", top: 0.45, size: 28 },
  },
  keepCoverPage: true,
  first: { use: "pdf", colour: "bw" },
  binding: choices.binding && choices.binding !== "None" ? choices.binding : "",
  doubleSided: !!choices.doubleSided,
});

function DesignForm({
  fileId,
  token,
  choices,
  page,
  product,
  onDone,
}: {
  fileId: string;
  token: DesignToken;
  choices: PrintChoices;
  page: DesignPage;
  product: ShopProduct;
  onDone: (design: PrintDesign) => void;
}) {
  const { file } = page;
  const saved = page.design;
  const total = file.pages;
  const both = !!product.bw && !!product.color;
  const [mode, setMode] = useState<Mode>(saved?.mode ?? (both ? "smart" : product.bw ? "bw" : "color"));
  const [range, setRange] = useState(saved ? (saved.pageRange ?? "") : (choices.pageRange ?? ""));
  /** The customer's own choices. A saved design is all theirs, so what we find in the pages never changes it. */
  const [chosen, setChosen] = useState<Record<number, boolean>>(() => {
    if (saved?.mode !== "smart") return {};
    const colour = new Set(pagesOf(saved.colourPages, total));
    return Object.fromEntries(Array.from({ length: total }, (_, i) => [i + 1, colour.has(i + 1)]));
  });
  const [bulk, setBulk] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [making, setMaking] = useState(!!saved?.book);
  const [book, setBook] = useState<Book>(() => {
    const fresh = bookFrom(choices);
    if (!saved?.book) return fresh;
    return { ...saved.book, cover: { ...saved.book.cover, college: saved.book.cover.college ?? fresh.cover.college, title: saved.book.cover.title ?? fresh.cover.title } };
  });
  const [spineText, setSpineText] = useState(saved?.book?.spine?.text ?? "");
  const [direction, setDirection] = useState<"down" | "up">(saved?.book?.spine?.direction ?? "down");
  const [artwork, setArtwork] = useState<{ name: string; picture: string | null } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [points, setPoints] = useState(595);
  const [sheets, setSheets] = useState<Record<number, Sheet>>({});
  const [failed, setFailed] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const [large, setLarge] = useState<{ page: number; picture: string } | null>(null);
  const [zoom, setZoom] = useState(false);
  const [priced, setPriced] = useState<{ key: string; quote: Quote | null; error: string | null } | null>(null);
  const [agreed, setAgreed] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preview = useRef<HTMLElement>(null);

  // Every page small, in order. Colour is looked for in the same picture.
  useEffect(() => {
    let live = true;
    let close: (() => void) | undefined;
    const run = async () => {
      const opened = await openPdf(page.url);
      close = opened.close;
      if (!live) return close();
      setPdf(opened.pdf);
      setPoints((await opened.pdf.getPage(1)).getViewport({ scale: 1 }).width);
      for (let n = 1; n <= opened.pdf.numPages && live; n++) {
        const canvas = await drawPage(opened.pdf, n, THUMB);
        const sheet = { picture: canvas.toDataURL("image/jpeg", 0.8), colour: hasColour(canvas) };
        if (live) setSheets((now) => ({ ...now, [n]: sheet }));
      }
    };
    run().catch(() => live && setFailed(true));
    return () => {
      live = false;
      close?.();
    };
  }, [page.url]);

  const rangeError = pickedPages(range, total).error;
  const kept = useMemo(() => (range.trim() && !rangeError ? pagesOf(range, total) : Array.from({ length: total }, (_, i) => i + 1)), [range, rangeError, total]);
  const isColour = (n: number) => (mode === "color" ? true : mode === "bw" ? false : (chosen[n] ?? sheets[n]?.colour ?? false));
  const checking = mode === "smart" && !failed && kept.some((n) => chosen[n] === undefined && !sheets[n]);
  const design = making ? book : null;
  const inside = insidePages(kept, isColour, design);
  const colourCount = inside.filter((p) => p.colour).length;
  const listed = inside.map((p, i) => ({ ...p, no: i + 1 })).filter((p) => show === "all" || p.colour === (show === "color"));
  const bulkError = bulk.trim() ? pickedPages(bulk, total).error : undefined;

  const bindings = product.options.find((o) => o.option === "binding")?.values.filter((v) => v !== "None") ?? [];
  const sides = product.options.some((o) => o.option === "doubleSided");
  const width = spineWidth(inside.length, book.doubleSided);
  const spineFits = book.binding === SPINE_BINDING && width >= SPINE_MIN_MM;
  const spineNote = !book.binding
    ? "Choose the binding first."
    : book.binding !== SPINE_BINDING
      ? `${book.binding} has no spine to print on.`
      : width < SPINE_MIN_MM
        ? `The spine will be about ${width} mm. Text needs at least ${SPINE_MIN_MM} mm, so it stays blank.`
        : `The spine will be about ${width} mm wide.`;
  const spine = making && spineFits && spineText.trim() ? { text: spineText.trim(), direction } : undefined;
  const coverPicture = book.cover.source === "page" ? (sheets[book.cover.page ?? 1]?.picture ?? null) : book.cover.source === "artwork" ? (artwork?.picture ?? null) : null;
  const coverShown = book.cover.source === "page" && large && large.page === book.cover.page ? large.picture : coverPicture;
  const ratio = 100 / points;

  // The price of these choices, from the shop's own prices.
  const paperSize = choices.paperSize || "A4";
  const options: Record<string, string> = {
    paperSize,
    ...(making ? (book.binding ? { binding: book.binding } : {}) : choices.binding ? { binding: choices.binding } : {}),
    ...((making ? book.doubleSided : choices.doubleSided) ? { doubleSided: "Double-sided" } : {}),
  };
  const priceKey = JSON.stringify([options, choices.copies, inside.length, colourCount, making && book.cover.colour]);
  const priceable = inside.length > 0 && !rangeError && !checking;
  useEffect(() => {
    if (!priceable) return;
    let live = true;
    const timer = setTimeout(() => {
      quoteOrder({
        shopId: choices.shopId,
        product: product.id,
        options,
        colour: colourCount ? "color" : "bw",
        quantity: choices.copies,
        fileIds: [],
        pages: inside.length,
        colourCount,
        ...(making ? { cover: book.cover.colour } : {}),
        method: undefined,
      })
        .then((quote) => live && setPriced({ key: priceKey, quote, error: null }))
        .catch((err) => live && setPriced({ key: priceKey, quote: null, error: formError(err).message }));
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // priceKey covers every input to the price.
  }, [priceKey, priceable]);
  const quote = priced?.key === priceKey ? priced.quote : null;

  // The page being looked at, large.
  const current = at === null ? null : (inside[Math.min(at, inside.length - 1)] ?? null);
  const largeNo = at === null ? null : at < 0 ? (book.cover.source === "page" ? (book.cover.page ?? 1) : null) : current ? (current.page ?? (book.cover.source === "page" ? (book.cover.page ?? 1) : null)) : null;
  useEffect(() => {
    if (!pdf || !largeNo) return;
    let live = true;
    drawPage(pdf, largeNo, LARGE).then(
      (canvas) => live && setLarge({ page: largeNo, picture: canvas.toDataURL("image/jpeg", 0.88) }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [pdf, largeNo]);

  /** Whatever changes, the preview and price have to be agreed again. */
  const body = {
    mode,
    pageRange: range.trim() || null,
    colourPages: mode === "smart" ? rangeOf(kept.filter(isColour)) : "",
    book: making
      ? {
          ...book,
          cover: {
            source: book.cover.source,
            ...(book.cover.source === "page" ? { page: book.cover.page } : {}),
            ...(book.cover.source === "artwork" ? { artworkId: book.cover.artworkId } : {}),
            colour: book.cover.colour,
            ...(book.cover.college?.text.trim() ? { college: book.cover.college } : {}),
            ...(book.cover.title?.text.trim() ? { title: book.cover.title } : {}),
          },
          spine,
        }
      : null,
  };
  const agreeKey = JSON.stringify([body, quote?.items ?? null]);

  const setCover = (next: Partial<Book["cover"]>) => setBook((now) => ({ ...now, cover: { ...now.cover, ...next } }));
  const setColourOf = (pages: number[], colour: boolean) => {
    if (mode !== "smart") {
      // Changing one page of a whole-document choice keeps the rest as they were.
      const whole = mode === "color";
      setChosen(Object.fromEntries(Array.from({ length: total }, (_, i) => [i + 1, pages.includes(i + 1) ? colour : whole])));
      setMode("smart");
    } else setChosen((now) => ({ ...now, ...Object.fromEntries(pages.map((n) => [n, colour])) }));
  };
  const flip = (p: InsidePage) => {
    if (!both) return;
    if (p.page === null) setBook((now) => ({ ...now, first: { ...now.first, colour: p.colour ? "bw" : "color" } }));
    else setColourOf([p.page], !p.colour);
  };

  const addArtwork = async (picked: File | undefined) => {
    if (!picked) return;
    setUploading(true);
    setError(null);
    try {
      const made = await uploadArtwork(fileId, token, picked);
      setArtwork({ name: made.name, picture: await pictureOf(picked, LARGE).catch(() => null) });
      setCover({ source: "artwork", artworkId: made.id });
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const problem = rangeError
    ? "Check the pages to print."
    : checking
      ? "Still looking for colour in your pages."
      : making && !book.binding
        ? "Choose the binding for your book."
        : making && book.cover.source === "artwork" && !book.cover.artworkId
          ? "Upload the cover artwork."
          : !inside.length
            ? "There are no pages to print."
            : null;

  const save = async () => {
    if (problem) return setError(problem);
    if (agreed !== agreeKey) return setError("Tick the box to say you checked the preview and the price.");
    setSaving(true);
    setError(null);
    try {
      const next = await saveDesign(fileId, token, body);
      if (next.design) onDone(next.design);
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setSaving(false);
    }
  };
  const look = (n: number) => {
    setAt(n);
    preview.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const colourChips = [
    ...(product.bw ? [{ key: "bw" as Colour, label: "Black & white" }] : []),
    ...(product.color ? [{ key: "color" as Colour, label: "Colour" }] : []),
  ];

  return (
    <div className={order.page}>
      <div>
        <h1 className={order.title}>Pages and colours</h1>
        <p className={order.small}>{`${file.name} · ${total} ${total === 1 ? "page" : "pages"}`}</p>
      </div>
      {failed && (
        <p className={order.error} role="alert">
          The pages couldn&apos;t be shown here. You can still choose colours by page number.
        </p>
      )}

      <section className={order.section}>
        <h2 className={order.overline}>Print mode</h2>
        <Chips
          label="Print mode"
          value={mode}
          onChange={setMode}
          options={[
            ...(product.bw ? [{ key: "bw" as Mode, label: `All black & white · ${money(product.bw)} a page` }] : []),
            ...(product.color ? [{ key: "color" as Mode, label: `All colour · ${money(product.color)} a page` }] : []),
            ...(both ? [{ key: "smart" as Mode, label: "Smart Print" }] : []),
          ]}
        />
        <p className={order.faint}>
          {mode === "smart"
            ? checking
              ? "Looking for colour in your pages…"
              : "Pages with colour in them are set to colour and the rest to black & white. Tap a page to change it."
            : both
              ? "Tap a page below to change just that one."
              : "This shop prints documents this way only."}
        </p>
        {total > 1 && (
          <Input
            label="Pages to print"
            value={range}
            onChange={(e) => setRange(e.target.value.slice(0, 200))}
            placeholder={`All ${total} pages, or type 1-3, 5`}
            error={rangeError}
            hint={range.trim() ? `${kept.length} of ${total} pages` : "Leave it empty to print every page"}
          />
        )}
        {both && total > 1 && (
          <div className={styles.bulk}>
            <Input label="Change several PDF pages" value={bulk} onChange={(e) => setBulk(e.target.value.slice(0, 200))} placeholder="Like 1-3, 5" error={bulkError} />
            <Button variant="secondary" disabled={!bulk.trim() || !!bulkError} onClick={() => setColourOf(pagesOf(bulk, total), true)}>
              Colour
            </Button>
            <Button variant="secondary" disabled={!bulk.trim() || !!bulkError} onClick={() => setColourOf(pagesOf(bulk, total), false)}>
              B&amp;W
            </Button>
          </div>
        )}
      </section>

      {bindings.length > 0 && (
        <section className={order.section}>
          <h2 className={order.overline}>Design your book</h2>
          <Switch checked={making} onChange={setMaking} description="A front cover, the first inside page and text on the spine">
            Add a cover
          </Switch>
          {making && (
            <>
              <span className={order.label}>Binding</span>
              <Chips label="Binding" value={book.binding} onChange={(binding) => setBook((now) => ({ ...now, binding }))} options={bindings.map((b) => ({ key: b, label: b }))} />
              {sides && (
                <Switch checked={book.doubleSided} onChange={(doubleSided) => setBook((now) => ({ ...now, doubleSided }))}>
                  Print on both sides
                </Switch>
              )}

              <h3 className={order.label}>1. Front cover</h3>
              <Chips
                label="Cover picture"
                value={book.cover.source}
                onChange={(source) => setCover({ source })}
                options={[
                  { key: "page", label: "A page of the PDF" },
                  { key: "artwork", label: "My own artwork" },
                  { key: "template", label: "Plain with a frame" },
                ]}
              />
              <div className={styles.split}>
                <div className={order.section}>
                  {book.cover.source === "page" && total > 1 && (
                    <Input
                      label="Which PDF page"
                      inputMode="numeric"
                      value={String(book.cover.page ?? "")}
                      onChange={(e) => setCover({ page: Math.min(total, Math.max(1, Number(e.target.value.replace(/\D/g, "").slice(0, 5)) || 1)) })}
                    />
                  )}
                  {book.cover.source === "artwork" && (
                    <label className={order.drop} data-busy={uploading || undefined}>
                      <Icon name="image" size={20} />
                      <span className={order.fileText}>
                        <span className={order.fileName}>{uploading ? "Uploading…" : (artwork?.name ?? (book.cover.artworkId ? "Your artwork is saved" : "Upload the artwork"))}</span>
                        <span className={order.faint}>PDF, JPG or PNG, up to 25 MB</span>
                      </span>
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png"
                        disabled={uploading}
                        onChange={(e) => {
                          void addArtwork(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                  <TextFields label="College name" value={book.cover.college!} onChange={(college) => setCover({ college })} />
                  <TextFields label="Project title" value={book.cover.title!} onChange={(title) => setCover({ title })} />
                  <span className={order.label}>Print the cover in</span>
                  <Chips label="Cover colour" value={book.cover.colour} onChange={(colour) => setCover({ colour })} options={colourChips} />
                </div>
                <span className={styles.sample}>
                  <CoverView picture={coverPicture} cover={book.cover} ratio={ratio} grey={book.cover.colour === "bw"} />
                  <span className={order.faint}>Keep words away from the edge</span>
                </span>
              </div>
              {book.cover.source === "page" && (
                <Switch
                  checked={book.keepCoverPage}
                  onChange={(keepCoverPage) => setBook((now) => ({ ...now, keepCoverPage }))}
                  description={book.keepCoverPage ? `PDF page ${book.cover.page ?? 1} is on the cover and inside the book` : `PDF page ${book.cover.page ?? 1} is only on the cover`}
                >
                  Keep this page inside the book
                </Switch>
              )}

              <h3 className={order.label}>2. First inside page</h3>
              <p className={order.faint}>The first sheet you see when you open the book.</p>
              <Chips
                label="First inside page"
                value={book.first.use}
                onChange={(use) => setBook((now) => ({ ...now, first: { ...now.first, use } }))}
                options={[
                  { key: "pdf", label: "First page of the PDF" },
                  { key: "insert", label: "Add the cover design before page 1" },
                  { key: "replace", label: "Cover design instead of page 1" },
                ]}
              />
              {book.first.use !== "pdf" && (
                <>
                  <span className={order.label}>Print that sheet in</span>
                  <Chips label="First inside page colour" value={book.first.colour} onChange={(colour) => setBook((now) => ({ ...now, first: { ...now.first, colour } }))} options={colourChips} />
                </>
              )}
              <div className={styles.open} aria-label="The book, open at the first inside page" role="img">
                <span className={styles.flap} />
                <span className={styles.firstSheet}>
                  {inside[0]?.page === null ? (
                    <CoverView picture={coverPicture} cover={book.cover} ratio={ratio} grey={!inside[0].colour} />
                  ) : inside[0] && sheets[inside[0].page!] ? (
                    <img src={sheets[inside[0].page!]!.picture} alt="" data-grey={!inside[0].colour || undefined} />
                  ) : (
                    <Skeleton height={160} radius={4} />
                  )}
                </span>
              </div>

              <h3 className={order.label}>3. Spine</h3>
              <p className={order.faint}>{spineNote}</p>
              {spineFits && (
                <>
                  <Input label="Text on the spine" value={spineText} maxLength={80} placeholder="Optional: Solar Tracker • 2026" onChange={(e) => setSpineText(e.target.value)} hint="Leave it empty for a blank spine" />
                  {spineText.trim() && (
                    <>
                      <Chips
                        label="Reading direction"
                        value={direction}
                        onChange={setDirection}
                        options={[
                          { key: "down", label: "Top to bottom" },
                          { key: "up", label: "Bottom to top" },
                        ]}
                      />
                      <span className={styles.strip} data-up={direction === "up" || undefined}>
                        {spineText}
                      </span>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </section>
      )}

      <section className={order.section} ref={preview}>
        <h2 className={order.overline}>{making ? "Preview book" : "Preview"}</h2>
        <p className={order.small} role="status">
          {`${inside.length} ${inside.length === 1 ? "page" : "pages"}: ${colourCount} colour, ${inside.length - colourCount} B&W${making ? " · plus the cover" : ""}`}
        </p>
        <Chips
          label="Show"
          value={show}
          onChange={setShow}
          options={[
            { key: "all", label: "All pages" },
            { key: "color", label: `Colour (${colourCount})` },
            { key: "bw", label: `B&W (${inside.length - colourCount})` },
          ]}
        />
        {at !== null && (
          <div className={styles.viewer}>
            <div className={styles.viewerBar}>
              <Button variant="secondary" disabled={at <= (making ? -1 : 0)} onClick={() => setAt(at - 1)}>
                Previous
              </Button>
              <strong>{at < 0 ? `Front cover · ${colourName(book.cover.colour === "color")}` : current ? `Page ${Math.min(at, inside.length - 1) + 1} of ${inside.length} · ${colourName(current.colour)}` : ""}</strong>
              <Button variant="secondary" disabled={at >= inside.length - 1} onClick={() => setAt(at + 1)}>
                Next
              </Button>
              <Button variant="secondary" onClick={() => setZoom(!zoom)}>
                {zoom ? "Fit" : "Zoom in"}
              </Button>
              {current && both && at >= 0 && (
                <Button variant="secondary" onClick={() => flip(current)}>
                  {current.colour ? "Make it B&W" : "Make it colour"}
                </Button>
              )}
              <Button variant="secondary" onClick={() => setAt(null)}>
                Close
              </Button>
            </div>
            <div className={styles.stage} data-zoom={zoom || undefined}>
              {at < 0 || current?.page === null ? (
                <>
                  {at < 0 && spine && (
                    <span className={styles.spine} data-up={direction === "up" || undefined}>
                      {spine.text}
                    </span>
                  )}
                  <CoverView picture={coverShown} cover={book.cover} ratio={ratio} grey={at < 0 ? book.cover.colour === "bw" : !current?.colour} />
                </>
              ) : current ? (
                <img src={large?.page === current.page ? large.picture : sheets[current.page!]?.picture} alt={`Page ${at + 1}, ${colourName(current.colour)}`} data-grey={!current.colour || undefined} />
              ) : null}
            </div>
          </div>
        )}
        <ol className={styles.grid}>
          {making && show === "all" && (
            <li className={styles.sheet}>
              <button type="button" className={styles.thumb} onClick={() => look(-1)} aria-label="Look at the front cover">
                <CoverView picture={coverPicture} cover={book.cover} ratio={ratio} grey={book.cover.colour === "bw"} />
              </button>
              <span className={styles.name}>Cover</span>
              <span className={styles.colour} data-colour={book.cover.colour === "color" || undefined}>
                {colourName(book.cover.colour === "color")}
              </span>
            </li>
          )}
          {listed.map((p) => (
            <li key={p.no} className={styles.sheet}>
              <button type="button" className={styles.thumb} onClick={() => look(p.no - 1)} aria-label={`Look at page ${p.no}`}>
                {p.page === null ? (
                  <CoverView picture={coverPicture} cover={book.cover} ratio={ratio} grey={!p.colour} />
                ) : sheets[p.page] ? (
                  <img src={sheets[p.page]!.picture} alt="" data-grey={!p.colour || undefined} />
                ) : failed ? (
                  <span className={styles.missing}>{p.page}</span>
                ) : (
                  <Skeleton height={150} radius={4} />
                )}
              </button>
              <span className={styles.name}>{p.page === null ? `${p.no} · cover design` : p.page === p.no ? `${p.no}` : `${p.no} · PDF page ${p.page}`}</span>
              <button type="button" className={styles.colour} data-colour={p.colour || undefined} disabled={!both} onClick={() => flip(p)} aria-label={`Page ${p.no}: ${colourName(p.colour)}. Change it`}>
                {colourName(p.colour)}
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className={order.section}>
        <h2 className={order.overline}>Price of the printing</h2>
        <div className={order.panel}>
          {quote ? (
            <dl className={order.prices}>
              {priceLines({ ...quote, platformFee: 0, discount: 0, delivery: 0, deliveryKnown: undefined }, "per_page").map((l) => (
                <div key={l.label} className={order.priceRow}>
                  <dt>{l.label}</dt>
                  <dd>{money(l.amount)}</dd>
                </div>
              ))}
              <div className={`${order.priceRow} ${order.total}`}>
                <dt>{`Printing, ${choices.copies} ${choices.copies === 1 ? "copy" : "copies"}`}</dt>
                <dd>{money(quote.items)}</dd>
              </div>
            </dl>
          ) : (
            <p className={order.faint}>{(priced?.key === priceKey && priced.error) || "Working out the price…"}</p>
          )}
        </div>
        <p className={order.faint}>Delivery and the platform fee are added on the order page.</p>
      </section>

      <label className={styles.agree}>
        <input type="checkbox" checked={agreed === agreeKey} onChange={(e) => setAgreed(e.target.checked ? agreeKey : null)} />
        <span>I checked the preview{making ? ", the cover" : ""} and the price. Print it like this.</span>
      </label>
      {error && (
        <p className={order.error} role="alert">
          {error}
        </p>
      )}
      <Button size="lg" onClick={() => void save()} loading={saving} disabled={uploading}>
        Use this design
      </Button>
    </div>
  );
}

/** Colour or black and white for each page, a cover and spine for a book, and a preview of the result. */
export function Designer({ fileId, token, choices, onDone }: { fileId: string; token: DesignToken; choices: PrintChoices; onDone: (design: PrintDesign) => void }) {
  const [loaded, setLoaded] = useState<{ page: DesignPage; product: ShopProduct } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { exp, t } = token;
  useEffect(() => {
    let live = true;
    Promise.all([getDesign(fileId, { exp, t }), getShop(choices.shopId)]).then(
      ([page, found]) => {
        if (!live) return;
        const product = found.catalog.find((p) => p.pricing === "per_page");
        if (product) setLoaded({ page, product });
        else setError("This shop doesn't print documents right now.");
      },
      (err) => live && setError(formError(err).message),
    );
    return () => {
      live = false;
    };
  }, [fileId, exp, t, choices.shopId]);
  if (error)
    return (
      <p className={order.error} role="alert">
        {error}
      </p>
    );
  if (!loaded) return <Skeleton height={420} radius={18} />;
  return <DesignForm fileId={fileId} token={token} choices={choices} page={loaded.page} product={loaded.product} onDone={onDone} />;
}
