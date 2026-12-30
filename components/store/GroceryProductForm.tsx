"use client";

import { useState } from "react";
import { Button, Icon, Input, Switch } from "@/components/ui";
import { Select, TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import type { GroceryProductInput, GroceryRules, PackInput, PackUnit, VendorProduct } from "@/lib/api/store";
import { PACK_UNITS, packText, paiseOfText, rupeesOf } from "@/lib/store";
import { useGroceryCategories } from "./grocery";
import {
  DeleteProduct,
  DESCRIPTION_MAX,
  digits,
  GST_RATES,
  gstBps,
  gstText,
  MAX_PRICE,
  MAX_STOCK,
  rupees,
  SKU_MAX,
  TITLE_MAX,
} from "./ProductForm";
import { aboutBody, aboutProblem, aboutState, ProductAbout, StarterPicker, type Starter } from "./ProductAbout";
import { ProductPhotos, type PendingPhoto, type PhotoActions } from "./ProductPhotos";
import order from "@/components/shop/order.module.css";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./store.module.css";

const MAX_QUANTITY = 100_000;

interface PackRow {
  key: string;
  quantity: string;
  unit: PackUnit;
  price: string;
  mrp: string;
  stock: string;
  sku: string;
}

let keys = 0;
const newKey = () => `p${++keys}`;
const emptyPack = (unit: PackUnit = "g"): PackRow => ({ key: newKey(), quantity: "", unit, price: "", mrp: "", stock: "", sku: "" });
const quantityInput = (text: string) => text.replace(/[^0-9.]/g, "").replace(/(\.\d{0,3}).*$/, "$1").slice(0, 9);

function packsOf(product: VendorProduct | null): PackRow[] {
  const rows = (product?.variants ?? []).flatMap((v) =>
    v.pack
      ? [
          {
            key: v.id,
            quantity: String(v.pack.quantity),
            unit: v.pack.unit,
            price: rupeesOf(v.price),
            mrp: v.mrp ? rupeesOf(v.mrp) : "",
            stock: String(v.stock),
            sku: v.sku ?? "",
          },
        ]
      : [],
  );
  return rows.length ? rows : [emptyPack()];
}

function packProblem(row: PackRow): string | null {
  const quantity = Number(row.quantity);
  if (!row.quantity.trim() || !(quantity > 0) || quantity > MAX_QUANTITY) return "A size such as 500 g or 1 kg";
  const price = paiseOfText(row.price);
  if (price === null || price < 100) return "Price of at least ₹1";
  if (price > MAX_PRICE) return "Price up to ₹1,00,000";
  if (row.mrp.trim()) {
    const mrp = paiseOfText(row.mrp);
    if (mrp === null || mrp < price) return "MRP at least the price";
    if (mrp > MAX_PRICE) return "MRP up to ₹1,00,000";
  }
  if (!/^\d+$/.test(row.stock.trim()) || Number(row.stock) > MAX_STOCK) return "Stock as a number";
  return null;
}

const packInput = (r: PackRow): PackInput => ({
  quantity: Number(r.quantity),
  unit: r.unit,
  price: paiseOfText(r.price)!,
  mrp: r.mrp.trim() ? paiseOfText(r.mrp) : null,
  stock: Number(r.stock),
  sku: r.sku.trim() || null,
});
const packsKey = (packs: PackInput[]) => JSON.stringify(packs.map((p) => [p.quantity, p.unit, p.price, p.mrp ?? null, p.stock, p.sku ?? null]));

export interface GroceryProductFormProps {
  product: VendorProduct | null;
  rules: GroceryRules;
  /** The owner adds and removes the photos; the team can't. */
  canPhoto: boolean;
  /** Saves the product; `changedPacks` says whether the packs need sending. For a new product, `photos` are uploaded after it's made. */
  onSave: (body: GroceryProductInput, changedPacks: boolean, photos: Blob[]) => Promise<void>;
  photoActions?: PhotoActions;
  onDelete?: () => Promise<void>;
}

/** A grocery product: its aisle, whether it's fresh food, and each pack size sold with its price, MRP and stock. */
export function GroceryProductForm({ product, rules, canPhoto, onSave, photoActions, onDelete }: GroceryProductFormProps) {
  const categories = useGroceryCategories();
  const [title, setTitle] = useState(product?.title ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [category, setCategory] = useState(product?.grocery?.category ?? "");
  const [perishable, setPerishable] = useState(product?.grocery?.perishable ?? false);
  const [packs, setPacks] = useState<PackRow[]>(() => packsOf(product));
  const [live, setLive] = useState(product ? product.status === "live" : true);
  const [hsn, setHsn] = useState(product?.hsn ?? "");
  const [gst, setGst] = useState(gstText(product?.gstRateBps));
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [about, setAbout] = useState(() => aboutState(product, true));
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<"ask" | "busy" | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const removed = product?.status === "removed";

  const setPack = (key: string, patch: Partial<PackRow>) => setPacks((now) => now.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const problems = packs.map(packProblem);
  const sizes = packs.map((p) => `${Number(p.quantity)}|${p.unit}`);
  const sameSize = new Set(sizes).size !== sizes.length;
  const tooMany = packs.length > rules.maxPacks;
  const titleProblem = title.trim().length < 2 ? "Give it a name of at least 2 letters" : null;
  const categoryProblem = category ? null : "Choose the aisle it goes in";
  const hsnProblem = hsn && !/^\d{4,8}$/.test(hsn) ? "4 to 8 digits" : null;
  const detailProblem = aboutProblem(about);
  const fill = (item: Starter) => {
    setTitle(item.title);
    if (categories?.some((c) => c.key === item.category)) setCategory(item.category);
    setPerishable(item.perishable);
    setAbout((now) => ({ ...now, diet: item.diet, ingredients: item.ingredients }));
  };
  const ok = !detailProblem && !titleProblem && !categoryProblem && !hsnProblem && !sameSize && !tooMany && packs.length > 0 && problems.every((p) => !p);
  const show = (message: string | null) => (checked ? (message ?? undefined) : undefined);

  const save = async () => {
    setChecked(true);
    setFailure(null);
    if (!ok) return;
    const body: GroceryProductInput = {
      title: title.trim(),
      description: description.trim() || null,
      category,
      perishable,
      packs: packs.map(packInput),
      hsn: hsn || null,
      gstRateBps: gstBps(gst),
      status: live ? "live" : "hidden",
      ...aboutBody(about),
    };
    const before = product ? packsKey(packsOf(product).filter((r) => !packProblem(r)).map(packInput)) : "";
    setSaving(true);
    try {
      await onSave(body, !product || before !== packsKey(body.packs), photos.map((p) => p.blob));
    } catch (err) {
      setFailure(formError(err).message);
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    if (!onDelete) return;
    setDeleting("busy");
    try {
      await onDelete();
    } catch (err) {
      setFailure(formError(err).message);
      setDeleting(null);
    }
  };

  return (
    <form
      className={vendor.form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {removed && product?.removal && (
        <p className={vendor.note} data-tone="danger">
          <Icon name="alert" size={20} />
          <span>
            <strong>Taken down by Ruxstar: </strong>
            {product.removal.reason} Customers can’t see it.
          </span>
        </p>
      )}

      <ProductPhotos product={product} canPhoto={canPhoto} pending={photos} onPending={setPhotos} actions={photoActions} onFailure={setFailure} where="store" />

      <h2 className={vendor.overline}>About it</h2>
      {!product && categories && <StarterPicker onPick={fill} />}
      <Input label="Name" value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} error={show(titleProblem)} placeholder="Toned milk" />
      <TextArea label="Description (optional)" value={description} onChange={setDescription} max={DESCRIPTION_MAX} placeholder="Brand, variety, how it’s packed…" />
      <label className={vendor.field}>
        <span className={vendor.label}>Aisle</span>
        <select
          className={vendor.select}
          value={category}
          aria-invalid={checked && !!categoryProblem ? true : undefined}
          onChange={(e) => setCategory(e.target.value)}
          disabled={!categories}
        >
          <option value="" disabled>
            {categories ? "Choose an aisle" : "Loading aisles…"}
          </option>
          {categories?.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        {checked && categoryProblem && (
          <span className={vendor.error} role="alert">
            {categoryProblem}
          </span>
        )}
      </label>
      <div className={vendor.switches}>
        <Switch
          checked={perishable}
          onChange={setPerishable}
          description={perishable ? "Marked fresh for customers. Fresh food can’t be returned." : "Fruit, vegetables, milk, bread, meat and other food that spoils."}
        >
          Fresh or perishable
        </Switch>
      </div>
      <ProductAbout value={about} onChange={setAbout} always problem={show(detailProblem)} />

      <h2 className={vendor.overline}>Packs</h2>
      <p className={order.small}>Each size you sell, such as 500 g and 1 kg, with its own price, MRP and stock.</p>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <caption className="sr-only">Size, price, MRP, stock and SKU for each pack</caption>
          <thead>
            <tr>
              <th scope="col">Size</th>
              <th scope="col">Unit</th>
              <th scope="col">Price (₹)</th>
              <th scope="col">MRP (₹)</th>
              <th scope="col">Stock</th>
              <th scope="col">SKU</th>
              <th scope="col">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {packs.map((r, i) => {
              const label = r.quantity ? packText(Number(r.quantity), r.unit) : `Pack ${i + 1}`;
              const problem = checked ? problems[i] : null;
              return (
                <tr key={r.key}>
                  <td>
                    <input
                      className={styles.cell}
                      inputMode="decimal"
                      value={r.quantity}
                      placeholder="500"
                      aria-label={`Size of pack ${i + 1}`}
                      aria-invalid={!!problem && problem.startsWith("A size")}
                      onChange={(e) => setPack(r.key, { quantity: quantityInput(e.target.value) })}
                    />
                  </td>
                  <td>
                    <select className={styles.cell} value={r.unit} aria-label={`Unit of ${label}`} onChange={(e) => setPack(r.key, { unit: e.target.value as PackUnit })}>
                      {PACK_UNITS.map((u) => (
                        <option key={u.key} value={u.key}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      className={styles.cell}
                      inputMode="decimal"
                      value={r.price}
                      aria-label={`Price of ${label}`}
                      aria-invalid={!!problem && problem.startsWith("Price")}
                      onChange={(e) => setPack(r.key, { price: rupees(e.target.value) })}
                    />
                  </td>
                  <td>
                    <input
                      className={styles.cell}
                      inputMode="decimal"
                      value={r.mrp}
                      placeholder="—"
                      aria-label={`MRP of ${label}`}
                      aria-invalid={!!problem && problem.startsWith("MRP")}
                      onChange={(e) => setPack(r.key, { mrp: rupees(e.target.value) })}
                    />
                  </td>
                  <td>
                    <input
                      className={styles.cell}
                      inputMode="numeric"
                      value={r.stock}
                      aria-label={`Stock of ${label}`}
                      aria-invalid={!!problem && problem.startsWith("Stock")}
                      onChange={(e) => setPack(r.key, { stock: digits(e.target.value) })}
                    />
                  </td>
                  <td>
                    <input
                      className={styles.cell}
                      value={r.sku}
                      maxLength={SKU_MAX}
                      placeholder="—"
                      aria-label={`SKU of ${label}`}
                      onChange={(e) => setPack(r.key, { sku: e.target.value })}
                    />
                  </td>
                  <td>
                    <Button
                      variant="ghost"
                      icon={<Icon name="trash" size={16} />}
                      aria-label={`Remove ${label}`}
                      disabled={packs.length === 1}
                      onClick={() => setPacks((now) => now.filter((p) => p.key !== r.key))}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {packs.length < rules.maxPacks && (
        <div>
          <Button variant="secondary" icon={<Icon name="plus" size={16} />} onClick={() => setPacks((now) => [...now, emptyPack(now.at(-1)?.unit)])}>
            Add a pack size
          </Button>
        </div>
      )}
      <p className={order.faint}>{`MRP is optional: when it’s higher than the price, customers see it struck through. Up to ${rules.maxPacks} packs.`}</p>
      {checked && (tooMany || sameSize || problems.some(Boolean)) && (
        <p className={vendor.error} role="alert">
          {tooMany ? `Up to ${rules.maxPacks} packs.` : sameSize ? "Each pack needs its own size." : `Check the packs marked in red: ${problems.find(Boolean)}.`}
        </p>
      )}
      {product && <p className={order.faint}>Changing the packs replaces them, stock included; a pack keeps its orders by its size. To change only stock, use Stock on the products list.</p>}

      <h2 className={vendor.overline}>For invoices (optional)</h2>
      <div className={order.pair}>
        <Input label="HSN code" value={hsn} inputMode="numeric" onChange={(e) => setHsn(digits(e.target.value, 8))} error={show(hsnProblem)} hint="Left blank, the aisle’s code is used." />
        <Select label="GST rate" value={gst} options={GST_RATES} placeholder="Choose a rate" onChange={setGst} />
      </div>

      <h2 className={vendor.overline}>On sale</h2>
      <div className={vendor.switches}>
        <Switch checked={live} onChange={setLive} disabled={removed} description={live ? "Customers can see and buy it." : "Hidden from customers. Turn it on when it’s ready."}>
          On sale
        </Switch>
      </div>

      {failure && (
        <p className={vendor.error} role="alert">
          {failure}
        </p>
      )}
      <div className={vendor.actions}>
        <Button type="submit" size="lg" loading={saving} disabled={removed}>
          {product ? "Save" : "Add product"}
        </Button>
        {product && onDelete && deleting !== "ask" && (
          <Button variant="ghost" icon={<Icon name="trash" size={16} />} disabled={saving} onClick={() => setDeleting("ask")}>
            Delete
          </Button>
        )}
      </div>
      {deleting && <DeleteProduct busy={deleting === "busy"} where="store" onDelete={() => void remove()} onKeep={() => setDeleting(null)} />}
    </form>
  );
}
