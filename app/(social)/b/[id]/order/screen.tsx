"use client";

import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Icon, Input } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useBack } from "@/components/social/Shell";
import { useMe, useOnSignedOut, useSignInFirst } from "@/components/social/session";
import { keepTyped, numberError } from "@/lib/numbers";
import { CheckoutCoupons } from "@/components/coupons/CheckoutCoupons";
import { CourierChoices } from "@/components/shop/CourierChoices";
import { DropLocation, PLACE_FIELDS } from "@/components/shop/DropLocation";
import { FileItem, PriceList } from "@/components/shop/OrderParts";
import { PaymentTerms } from "@/components/shop/PaymentTerms";
import { DesignChoice } from "@/components/shop/DesignCheck";
import { DesignDialog } from "@/components/print/DesignDialog";
import { designLine, designLink, type DesignToken, type PrintDesign } from "@/lib/print-design";
import { customerTerms, getPodTerms, type PodTerms } from "@/lib/api/terms";
import { formError, getMe } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import {
  customSizeHint,
  customSizeOf,
  isCustomSize,
  myOrders,
  pagesLine,
  pickedPages,
  placeOrder,
  previewFileLink,
  PRINT_FILE_MAX_BYTES,
  PRINT_FILE_TYPES,
  quoteOrder,
  requiredOption,
  SIZE_UNITS,
  sizeError,
  uploadPrintFile,
  type OrderAddress,
  type PrintFile,
  type Quote,
  type SizeText,
} from "@/lib/api/orders";
import { byGroup, getShop, money, OPTION_LABELS, pickupLine, readyLine, type Shop, type ShopProduct } from "@/lib/api/shops";
import social from "@/components/social/social.module.css";
import shopStyles from "@/components/shop/shop.module.css";
import styles from "@/components/shop/order.module.css";

const MAX_FILES = 10;
const MAX_QUANTITY = 10_000;
const MAX_PAGES = 5_000;
const QUOTE_DELAY_MS = 350;

const digits = (text: string, max: number) => text.replace(/\D/g, "").slice(0, max);
const titleCase = (text: string) => text.replace(/\b\p{L}/gu, (c) => c.toUpperCase());

/** Binding starts at "None"; paper size at A4. Everything else is the customer's call. */
function defaultsFor(product: ShopProduct): Record<string, string> {
  const picked: Record<string, string> = {};
  for (const { option, values } of product.options) {
    if (values.includes("None")) picked[option] = "None";
    else if (option === "paperSize" && values.includes("A4")) picked[option] = "A4";
  }
  return picked;
}

const colourFor = (product: ShopProduct): "bw" | "color" | undefined =>
  product.pricing !== "per_page" ? undefined : product.bw ? "bw" : product.color ? "color" : undefined;

function deliversTo(shop: Shop, city: string) {
  const name = city.trim().toLowerCase();
  return !name || shop.deliversEverywhere || shop.cities.includes(name) || shop.city.toLowerCase() === name;
}

function Chips<K extends string>({ options, value, onChange, small }: { options: { key: K; label: string }[]; value: K; onChange: (key: K) => void; small?: boolean }) {
  return (
    <div className={shopStyles.chips}>
      {options.map((o) => (
        <button key={o.key} type="button" className={small ? shopStyles.subChip : shopStyles.chip} aria-pressed={o.key === value} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function OptionPicker({
  product,
  option,
  values,
  value,
  invalid,
  onChange,
}: {
  product: ShopProduct;
  option: string;
  values: string[];
  value: string;
  invalid?: boolean;
  onChange: (v: string) => void;
}) {
  const required = option === requiredOption(product);
  const extra = (v: string) => product.extras.find((x) => x.option === option && x.value === v)?.price;
  const choices = [
    ...(required || values.includes("None") ? [] : [{ key: "", label: option === "doubleSided" ? "Single-sided" : "Any" }]),
    ...values.map((v) => ({ key: v, label: extra(v) ? `${v} +${money(extra(v)!)} a ${product.pricing === "per_page" ? "page" : "piece"}` : v })),
  ];
  return (
    <div className={styles.section}>
      <span className={styles.label} data-invalid={invalid || undefined}>
        {OPTION_LABELS[option] ?? option}
        {invalid ? <span className={styles.invalidNote}> · choose one</span> : required && <span className={styles.faint}> · required</span>}
      </span>
      <Chips small options={choices} value={value} onChange={onChange} />
    </div>
  );
}

function OrderForm({ shop, initialProduct }: { shop: Shop; initialProduct?: string }) {
  const back = useBack();
  // Signed out, this is an estimate: no file, address or coupon.
  const guest = useMe() === null;
  const signIn = useSignInFirst();
  const [productId, setProductId] = useState(() => (shop.catalog.find((p) => p.id === initialProduct) ?? shop.catalog[0]).id);
  const product = shop.catalog.find((p) => p.id === productId)!;
  const perPage = product.pricing === "per_page";
  const [options, setOptions] = useState(() => defaultsFor(product));
  const [colour, setColour] = useState(() => colourFor(product));
  const [quantity, setQuantity] = useState(() => String(perPage ? 1 : product.minQuantity));
  const [pageText, setPageText] = useState("1");
  const [sizeText, setSizeText] = useState<SizeText>({ width: "", height: "", unit: "cm" });
  const [files, setFiles] = useState<PrintFile[]>([]);
  const [ranges, setRanges] = useState<Record<string, string>>({});
  /** The confirmed page design of a file, by its id. A book is ordered as the files made from it. */
  const [designs, setDesigns] = useState<Record<string, PrintDesign>>({});
  const [designing, setDesigning] = useState<{ file: PrintFile; token: DesignToken } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [address, setAddress] = useState<OrderAddress>({ name: "", phone: "", line: "", landmark: "", city: shop.city, pincode: "", point: null });
  /** The pin was set here, not carried over from an earlier order. */
  const [pinned, setPinned] = useState(false);
  const [method, setMethod] = useState<"delivery" | "pickup">("delivery");
  const pickup = method === "pickup" ? shop.pickup : null;
  const [note, setNote] = useState("");
  const [showDesign, setShowDesign] = useState(false);
  const [couponCode, setCouponCode] = useState<string | null>(null);
  /** Null is the recommended one. */
  const [courierId, setCourierId] = useState<number | null>(null);
  /** Goes up when the price has to be asked again for the same choices. */
  const [asked, setAsked] = useState(0);
  const [priced, setPriced] = useState<{ key: string; quote: Quote | null; error: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  // Set on the first Pay with something missing; from then on the missing fields show in red.
  const [checked, setChecked] = useState(false);
  const attempt = useRef(newIdempotencyKey());
  const [terms, setTerms] = useState<PodTerms | null>(null);

  useEffect(() => {
    let live = true;
    getPodTerms()
      .then((t) => live && setTerms(t))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const quantityError = numberError(quantity, "whole", { min: 1, max: MAX_QUANTITY });
  const qty = quantityError ? 0 : Number(quantity);
  const fileIds = files.flatMap((f) => (perPage && designs[f.id] ? designs[f.id].files.map((made) => made.id) : [f.id]));
  // The pages typed for each PDF stay as typed, so fixing one file never clears another.
  const canPick = (f: PrintFile) => perPage && f.pages > 1 && !f.locked && !designs[f.id];
  const canDesign = (f: PrintFile) => perPage && f.contentType === "application/pdf" && !f.locked;
  const rangeError = files.some((f) => canPick(f) && pickedPages(ranges[f.id] ?? "", f.pages).error);
  const pageRanges = files.filter((f) => canPick(f) && ranges[f.id]?.trim()).map((f) => ({ fileId: f.id, pages: ranges[f.id].trim() }));
  const askPages = perPage && !files.length;
  const pagesError = askPages ? numberError(pageText, "whole", { min: 1, max: MAX_PAGES }) : undefined;
  const pages = askPages && !pagesError ? Number(pageText) : undefined;
  const needs = requiredOption(product);
  const missing = product.options.some((o) => o.option === needs) && !options[needs];
  const custom = isCustomSize(options[needs]);
  const customSize = custom ? customSizeOf(sizeText) : undefined;
  const sizeMissing = custom && !customSize;

  // The last order's address, or the account's name, phone and city.
  useEffect(() => {
    if (guest) return;
    let live = true;
    Promise.all([myOrders().catch(() => null), getMe().catch(() => null)]).then(([orders, me]) => {
      if (!live) return;
      const last = orders?.items.find((o) => o.method !== "pickup")?.address;
      setAddress((now) =>
        now.name || now.phone || now.line
          ? now
          : (last ?? { name: me?.name ?? "", phone: (me?.phone ?? "").replace(/\D/g, "").slice(-10), line: "", landmark: "", city: me?.city || shop.city, pincode: "", point: null }),
      );
    });
    return () => {
      live = false;
    };
  }, [guest, shop.city]);

  // Only a per-km fee depends on where it goes; then the address counts once it can be found on the map.
  const byDistance = !pickup && shop.deliveryFee.perKm > 0;
  const findable = !!address.point || (/^[1-9]\d{5}$/.test(address.pincode) && address.line.trim().length >= 5);
  const gate = address.landmark?.trim();
  const drop = byDistance && findable ? { line: address.line.trim(), city: address.city.trim(), pincode: address.pincode, ...(gate ? { landmark: gate } : {}), point: address.point ?? null } : undefined;
  // Outside the Ruxstar area some products go by a courier company the customer picks; the pincode is enough to ask.
  const byCourier = !guest && !pickup && !!product.byCourier;
  const goesTo = drop ?? (byCourier && /^[1-9]\d{5}$/.test(address.pincode) ? { city: address.city.trim() || undefined, pincode: address.pincode } : undefined);
  const courier = byCourier ? courierId : undefined;
  const choiceKey = JSON.stringify([productId, options, customSize, colour, qty, fileIds, pageRanges, pages, couponCode, goesTo, method, courier, asked]);
  const priceable = !rangeError && !missing && !sizeMissing && !pagesError && qty >= 1 && !(perPage && !colour);
  const current = priceable && priced?.key === choiceKey ? priced : null;
  const quote = current?.quote ?? null;
  const quoteError = current?.error ?? null;
  const pricing = priceable && !quote && !quoteError;
  // The offers stay on screen while a new price loads, so the list doesn't jump.
  const offers = priceable ? (priced?.quote?.offers ?? null) : null;
  const couriers = priceable && byCourier && goesTo && !quoteError ? (priced?.quote?.couriers ?? null) : null;
  useEffect(() => {
    attempt.current = newIdempotencyKey();
    if (!priceable) return;
    let live = true;
    const timer = setTimeout(() => {
      quoteOrder({ shopId: shop.id, product: productId, options, customSize, colour, quantity: qty, fileIds, pageRanges, pages, couponCode: couponCode ?? undefined, address: goesTo, method, courier })
        .then((q) => live && setPriced({ key: choiceKey, quote: q, error: null }))
        .catch((err) => live && setPriced({ key: choiceKey, quote: null, error: formError(err).message }));
    }, QUOTE_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // choiceKey covers every input to the quote.
  }, [choiceKey]);

  const pick = (id: string) => {
    const next = shop.catalog.find((p) => p.id === id)!;
    setProductId(next.id);
    setOptions(defaultsFor(next));
    setColour(colourFor(next));
    setQuantity(String(next.pricing === "per_page" ? 1 : next.minQuantity));
  };

  const addFile = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!(PRINT_FILE_TYPES as readonly string[]).includes(file.type)) {
      setError("Add a PDF, JPG or PNG file.");
      return;
    }
    if (file.size > PRINT_FILE_MAX_BYTES) {
      setError("Files can be up to 25 MB. Compress it or split it and try again.");
      return;
    }
    setUploading(true);
    try {
      const saved = await uploadPrintFile(file);
      setFiles((now) => [...now, saved]);
    } catch (err) {
      setError(formError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const preview = async (file: PrintFile) => {
    // Opened before the request so the browser does not block it as a pop-up.
    const tab = window.open("", "_blank");
    try {
      const { url } = await previewFileLink(file.id, pageRanges.find((r) => r.fileId === file.id)?.pages);
      if (tab) tab.location.href = url;
      else window.location.assign(url);
    } catch (err) {
      tab?.close();
      setError(formError(err).message);
    }
  };

  const openDesign = async (file: PrintFile) => {
    setError(null);
    try {
      const { exp, t } = await designLink(file.id);
      setDesigning({ file, token: { exp, t } });
    } catch (err) {
      setError(formError(err).message);
    }
  };
  const keepDesign = (file: PrintFile, design: PrintDesign) => {
    setDesigns((now) => ({ ...now, [file.id]: design }));
    setDesigning(null);
    const book = design.book;
    if (book) {
      setOptions((now) => {
        const next: Record<string, string> = { ...now, binding: book.binding };
        if (book.doubleSided) next.doubleSided = "Double-sided";
        else delete next.doubleSided;
        return next;
      });
    }
  };

  const set = (field: keyof OrderAddress) => (text: string) =>
    setAddress((now) => ({
      ...now,
      [field]: field === "phone" ? digits(text, 10) : field === "pincode" ? digits(text, 6) : text,
      ...(!pinned && PLACE_FIELDS.includes(field) ? { point: null } : {}),
    }));
  const cityOk = deliversTo(shop, address.city);
  const fieldErrors: Partial<Record<keyof OrderAddress, string>> = {
    ...(address.name.trim().length < 2 ? { name: pickup ? "Enter the name of who will collect it" : "Enter the name to deliver to" } : {}),
    ...(!/^[6-9]\d{9}$/.test(address.phone) ? { phone: "Enter a 10-digit mobile number" } : {}),
    ...(!pickup && address.line.trim().length < 5 ? { line: "Enter the house, street and area" } : {}),
    ...(!pickup && address.city.trim().length < 2 ? { city: "Enter the city" } : {}),
    ...(!pickup && !/^[1-9]\d{5}$/.test(address.pincode) ? { pincode: "Enter the 6-digit pincode" } : {}),
  };
  const addressOk = Object.keys(fieldErrors).length === 0 && (!!pickup || cityOk);
  const filled = files.length > 0 && !rangeError && !missing && !sizeMissing && qty >= 1 && !(perPage && !colour) && addressOk;
  const ready = !!quote && filled && shop.open && !uploading;
  const show = (message: string | undefined) => (checked ? message : undefined);

  const place = async () => {
    if (!filled) {
      setChecked(true);
      return;
    }
    if (!ready) {
      if (quoteError) setError(quoteError);
      return;
    }
    setPlacing(true);
    setError(null);
    const picked = quote.couriers?.find((c) => c.id === quote.courier);
    try {
      const { order, checkoutUrl } = await placeOrder(
        {
          shopId: shop.id,
          product: product.id,
          options,
          customSize,
          colour,
          quantity: qty,
          fileIds,
          pageRanges,
          ...(pickup
            ? { method, contact: { name: address.name.trim(), phone: address.phone } }
            : { address: { ...address, name: address.name.trim(), line: address.line.trim(), city: address.city.trim(), landmark: address.landmark?.trim() || undefined } }),
          note: note.trim() || undefined,
          designCheck: (!perPage && showDesign) || undefined,
          couponCode: quote?.coupon?.code,
          courier: picked && { id: picked.id, charge: picked.charge, due: picked.due },
          returnTo: `${window.location.origin}/orders`,
        },
        attempt.current,
      );
      // Back from the checkout page lands on the order, not this form.
      window.history.replaceState(null, "", `/orders/${order.id}`);
      window.location.assign(checkoutUrl);
    } catch (err) {
      setError(formError(err).message);
      if (picked && formError(err).code === "CONFLICT") setAsked((n) => n + 1);
      if (!keepIdempotencyKey(err)) attempt.current = newIdempotencyKey();
      setPlacing(false);
    }
  };

  const hint = guest ? (quote && !quote.deliveryKnown ? "Estimate, before delivery by distance" : null) : !files.length ? "Add the file to print" : rangeError ? "Check the pages to print" : missing ? `Choose a ${needs === "size" ? "size" : "paper size"}` : sizeMissing ? "Enter the width and height" : !addressOk ? (pickup ? "Fill in who will collect it" : "Fill in the delivery address") : null;

  return (
    <div className={styles.page}>
      {designing && (
        <DesignDialog
          fileId={designing.file.id}
          token={designing.token}
          choices={{
            shopId: shop.id,
            paperSize: options.paperSize,
            binding: options.binding,
            doubleSided: !!options.doubleSided,
            copies: Math.max(1, qty),
            pageRange: ranges[designing.file.id],
          }}
          onDone={(design) => keepDesign(designing.file, design)}
          onClose={() => setDesigning(null)}
        />
      )}
      <button type="button" className={social.back} onClick={back}>
        <Icon name="arrow-left" size={18} /> Back
      </button>
      <div>
        <h1 className={styles.title}>Place order</h1>
        <p className={styles.small}>{shop.name}</p>
      </div>

      <section className={styles.section}>
        <h2 className={styles.overline}>What to print</h2>
        {byGroup(shop.catalog).map((group) => (
          <div key={group.heading} className={styles.section} role="group" aria-label={group.heading}>
            <span className={styles.label}>{group.heading}</span>
            <Chips options={group.products.map((p) => ({ key: p.id as string, label: p.label }))} value={productId as string} onChange={pick} />
          </div>
        ))}
      </section>

      {product.options.map(({ option, values }) => (
        <OptionPicker
          key={`${productId}-${option}`}
          product={product}
          option={option}
          values={values}
          value={options[option] ?? ""}
          invalid={checked && option === needs && missing}
          onChange={(v) =>
            setOptions((now) => {
              const next = { ...now };
              if (v) next[option] = v;
              else delete next[option];
              return next;
            })
          }
        />
      ))}

      {custom && (
        <div className={styles.section}>
          <span className={styles.label}>Custom size</span>
          <Chips small value={sizeText.unit} onChange={(unit) => setSizeText((now) => ({ ...now, unit }))} options={SIZE_UNITS.map((u) => ({ key: u, label: u }))} />
          <div className={styles.evenPair}>
            {(["width", "height"] as const).map((side) => (
              <Input
                key={side}
                label={`${side === "width" ? "Width" : "Height"} (${sizeText.unit})`}
                inputMode="decimal"
                value={sizeText[side]}
                onChange={(e) => setSizeText((now) => ({ ...now, [side]: keepTyped(e.target.value, 7) }))}
                error={checked || sizeText[side] ? sizeError(sizeText[side]) : undefined}
              />
            ))}
          </div>
          <span className={styles.faint}>{customSizeHint(productId)}</span>
        </div>
      )}

      {perPage && (
        <div className={styles.section}>
          <span className={styles.label} data-invalid={(checked && !colour) || undefined}>
            Print in
            {checked && !colour && <span className={styles.invalidNote}> · choose one</span>}
          </span>
          <Chips
            small
            value={colour ?? ""}
            onChange={(v) => setColour(v as "bw" | "color")}
            options={[
              ...(product.bw ? [{ key: "bw", label: `Black & white · ${money(product.bw)} a page` }] : []),
              ...(product.color ? [{ key: "color", label: `Colour · ${money(product.color)} a page` }] : []),
            ]}
          />
        </div>
      )}

      {askPages && (
        <Input
          label="Pages in your file"
          inputMode="numeric"
          value={pageText}
          onChange={(e) => setPageText(keepTyped(e.target.value, 8))}
          error={pagesError}
          hint={guest ? "For the estimate" : "For the estimate. We count the pages when you add your file."}
        />
      )}

      <Input
        label={perPage ? "Copies" : "Quantity"}
        inputMode="decimal"
        value={quantity}
        onChange={(e) => setQuantity(keepTyped(e.target.value, 8))}
        error={quantityError === "Enter at least 1" ? `Enter at least 1` : quantityError}
        hint={perPage && quote ? pagesLine(quote.pages, qty) : product.minQuantity > 1 ? `Minimum ${product.minQuantity}${perPage ? " pages" : ""}` : perPage ? "Every page of your files, this many times" : undefined}
      />

      {!guest && (
        <section className={styles.section}>
          <h2 className={styles.overline}>Your files</h2>
          {files.map((file) => {
            const range = ranges[file.id] ?? "";
            const picked = pickedPages(range, file.pages);
            return (
              <div key={file.id} className={styles.section}>
                <FileItem
                  file={file}
                  action={
                    <>
                      <button type="button" className={styles.fileDownload} disabled={canPick(file) && !!picked.error} onClick={() => void preview(file)}>
                        Preview
                      </button>
                      <button type="button" className={styles.remove} aria-label={`Remove ${file.name}`} onClick={() => setFiles((now) => now.filter((f) => f.id !== file.id))}>
                        <Icon name="close" size={18} />
                      </button>
                    </>
                  }
                />
                {canPick(file) && (
                  <Input
                    label={`Pages to print from ${file.name}`}
                    value={range}
                    onChange={(e) => setRanges((now) => ({ ...now, [file.id]: keepTyped(e.target.value, 200) }))}
                    placeholder={`All ${file.pages} pages, or type 1-3, 5`}
                    error={picked.error}
                    hint={range.trim() ? `${picked.count} of ${file.pages} pages` : "Leave it empty to print every page"}
                  />
                )}
                {canDesign(file) && (
                  <div className={styles.panel}>
                    <strong>{designs[file.id] ? "Your pages are set" : "Colour for some pages only, or a book cover?"}</strong>
                    <p className={styles.small}>{designs[file.id] ? designLine(designs[file.id]) : "Choose colour or black & white for each page, add a cover and see a preview."}</p>
                    <Button variant="secondary" onClick={() => void openDesign(file)}>
                      {designs[file.id] ? "Change pages and colours" : "Choose pages and colours"}
                    </Button>
                  </div>
                )}
                {perPage && file.locked && <span className={styles.faint}>This PDF is locked with a password, so every page will be printed.</span>}
              </div>
            );
          })}
          {files.length < MAX_FILES && (
            <label className={styles.drop} data-busy={uploading || undefined} data-invalid={(checked && !files.length) || undefined}>
              <Icon name="plus" size={20} />
              <span className={styles.fileText}>
                <span className={styles.fileName}>{uploading ? "Uploading…" : files.length ? "Add another file" : "Add a file"}</span>
                {checked && !files.length ? (
                  <span className={styles.invalidNote}>Add the file you want printed.</span>
                ) : (
                  <span className={styles.faint}>PDF, JPG or PNG, up to 25 MB. Only this shop can open it.</span>
                )}
              </span>
              <input
                type="file"
                accept={PRINT_FILE_TYPES.join(",")}
                disabled={uploading}
                onChange={(e) => {
                  void addFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {terms && (
            <p className={styles.faint}>{`The shop can open your files for ${terms.shopFilesHours} hours after delivery, and you can for ${terms.filesDays} days. Then they're deleted, or soon after an order is cancelled. A file you upload and don't order is deleted after 24 hours.`}</p>
          )}
        </section>
      )}

      {shop.pickup && (
        <section className={styles.section}>
          <h2 className={styles.overline}>Delivery or pickup</h2>
          <Chips
            value={method}
            onChange={setMethod}
            options={[
              { key: "delivery", label: "Delivery" },
              { key: "pickup", label: "Pickup" },
            ]}
          />
          {pickup && (
            <div className={styles.panel}>
              <strong>{`Collect from ${shop.name}`}</strong>
              <p className={styles.small}>{pickupLine(pickup)}</p>
              <p className={styles.small}>{`${readyLine(quote?.turnaroundDays ?? product.turnaroundDays)}. We'll tell you when to collect it.`}</p>
              <p className={styles.faint}>No delivery charge.</p>
            </div>
          )}
        </section>
      )}

      {!guest && (
        <section className={styles.section}>
          <h2 className={styles.overline}>{pickup ? "Who will collect it" : "Deliver to"}</h2>
          <Input label="Name" value={address.name} onChange={(e) => set("name")(e.target.value)} maxLength={80} autoComplete="name" error={show(fieldErrors.name)} />
          <Input
            label="Phone"
            prefix="+91"
            value={address.phone}
            onChange={(e) => set("phone")(e.target.value)}
            inputMode="tel"
            maxLength={10}
            autoComplete="tel-national"
            error={show(fieldErrors.phone)}
          />
          {!pickup && (
            <>
              <Input
                label="House, street and area"
                value={address.line}
                onChange={(e) => set("line")(e.target.value)}
                maxLength={300}
                autoComplete="street-address"
                error={show(fieldErrors.line)}
              />
              <Input
                label="Gate or landmark"
                value={address.landmark ?? ""}
                onChange={(e) => set("landmark")(e.target.value)}
                maxLength={120}
                placeholder="Optional: north gate, block C"
              />
              <DropLocation
                point={address.point ?? null}
                onLocated={(point, found) => {
                  setPinned(true);
                  setAddress((now) => ({
                    ...now,
                    point,
                    city: found.city && !now.city.trim() ? found.city : now.city,
                  }));
                }}
                onClear={() => setAddress((now) => ({ ...now, point: null }))}
              />
              <div className={styles.pair}>
                <Input
                  label="City"
                  value={address.city}
                  onChange={(e) => set("city")(e.target.value)}
                  maxLength={60}
                  autoComplete="address-level2"
                  error={cityOk ? show(fieldErrors.city) : `${shop.name} delivers to ${shop.cities.map(titleCase).join(", ") || shop.city} only`}
                />
                <Input
                  label="Pincode"
                  value={address.pincode}
                  onChange={(e) => set("pincode")(e.target.value)}
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="postal-code"
                  error={show(fieldErrors.pincode)}
                />
              </div>
            </>
          )}
          <label className={styles.label} htmlFor="order-note">
            Note for the shop
          </label>
          <textarea
            id="order-note"
            className={styles.textarea}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Optional: colours, placement, deadline…"
          />
          {!perPage && <DesignChoice value={showDesign} onChange={setShowDesign} />}
        </section>
      )}

      {!!couriers?.length && <CourierChoices couriers={couriers} value={quote?.courier ?? courierId} onChange={setCourierId} />}

      {!guest && priceable && (
        <section className={styles.section}>
          <h2 className={styles.overline}>Offers</h2>
          <CheckoutCoupons
            offers={offers}
            applied={quote?.coupon ?? null}
            discount={quote?.discount ?? 0}
            problem={quote?.couponProblem ?? null}
            onApply={setCouponCode}
            onRemove={() => setCouponCode(null)}
          />
        </section>
      )}

      <section className={styles.section}>
        <h2 className={styles.overline}>Price</h2>
        <div className={styles.panel}>
          {quote ? (
            <PriceList price={pickup ? { ...quote, deliveryKnown: undefined } : quote} pricing={product.pricing} />
          ) : (
            <p className={quoteError ? styles.error : styles.faint}>
              {quoteError ?? (missing ? `Choose a ${needs === "size" ? "size" : "paper size"} to see the price.` : rangeError ? "Check the pages to print to see the price." : pagesError ? "Enter the number of pages to see the price." : sizeMissing ? "Enter the width and height to see the price." : "Working out the price…")}
            </p>
          )}
        </div>
      </section>

      {terms && (
        <section className={styles.section}>
          <h2 className={styles.overline}>Before you pay</h2>
          <PaymentTerms terms={customerTerms(terms)} />
          <p className={styles.faint}>By paying, you agree to these.</p>
        </section>
      )}

      {(error || (checked && !filled)) && (
        <p className={styles.error} role="alert">
          {error ?? "Fill in the fields marked in red to pay."}
        </p>
      )}
      <div className={styles.bar}>
        <span className={styles.barText}>
          {quote ? (
            <strong>{money(quote.total)}</strong>
          ) : priceable && !quoteError ? (
            <span className={styles.totalLoading} role="status" aria-label="Working out the price" />
          ) : (
            <strong>—</strong>
          )}
          <span className={styles.faint}>{!shop.open ? "This shop is closed right now" : (hint ?? readyLine(quote?.turnaroundDays ?? product.turnaroundDays))}</span>
        </span>
        {guest ? (
          <Button size="lg" onClick={signIn}>
            Sign in to order
          </Button>
        ) : (
          <Button size="lg" onClick={place} loading={placing} disabled={!shop.open || uploading || pricing}>
            {pricing ? "Working out the price…" : "Pay"}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Ordering from a print shop: what to print, the file, where to deliver, then payment on Cashfree. Same as the app. */
export function PlaceOrderScreen({ id, product }: { id: string; product?: string }) {
  const me = useMe();
  const onSignedOut = useOnSignedOut();
  const viewer = me === undefined ? undefined : (me?.id ?? "signed-out");
  const [loaded, setLoaded] = useState<{ viewer: string; shop: Shop } | null>(null);
  const [failed, setFailed] = useState<{ viewer: string; error: unknown } | null>(null);
  const shop = loaded && loaded.viewer === viewer ? loaded.shop : null;
  const error = failed && failed.viewer === viewer ? failed.error : null;

  useEffect(() => {
    if (viewer === undefined) return;
    let live = true;
    getShop(id).then(
      (s) => live && setLoaded({ viewer, shop: s }),
      (err) => live && !onSignedOut(err) && setFailed({ viewer, error: err }),
    );
    return () => {
      live = false;
    };
  }, [id, onSignedOut, viewer]);

  if (shop?.yours) {
    return (
      <Empty title="This is your shop">
        <p>You can&apos;t order from your own print shop.</p>
        <ButtonLink href={`/b/${id}`} variant="secondary">
          Back to the shop
        </ButtonLink>
      </Empty>
    );
  }
  if (shop && shop.catalog.length) return <OrderForm shop={shop} initialProduct={product} />;
  if (shop || error) {
    return (
      <Empty title={shop ? "Nothing to order yet" : "Could not load this shop"}>
        <p>{shop ? "This shop has not priced anything yet." : formError(error).message}</p>
        <ButtonLink href={`/b/${id}`} variant="secondary">
          Back to the shop
        </ButtonLink>
      </Empty>
    );
  }
  return (
    <div className={styles.page} aria-busy>
      <div className={shopStyles.skeletonCard} />
    </div>
  );
}
