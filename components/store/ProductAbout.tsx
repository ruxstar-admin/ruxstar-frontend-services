"use client";

import { useEffect, useId, useState } from "react";
import { Button, Icon, Input, Switch } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { productStarters, type ProductStarters } from "@/lib/api/store";
import type { Diet, ProductAboutInput, ProductDetail, SellUnit, Spec } from "@/lib/api/store-types";
import { DIETS, DietMark } from "./DietMark";
import order from "@/components/shop/order.module.css";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./store.module.css";

export const SELL_UNITS: SellUnit[] = ["piece", "kg", "g", "litre", "kilolitre", "ml", "pack", "box", "dozen", "pair", "set", "metre", "sq ft"];
const MAX_INGREDIENTS = 40;
const MAX_SPECS = 15;
const DISCLAIMER_MAX = 500;

export type Starter = ProductStarters["groups"][number]["items"][number];
export interface AboutState {
  food: boolean;
  diet: Diet | null;
  ingredients: string[];
  specs: Spec[];
  disclaimer: string;
  unit: SellUnit | null;
  noReturns: boolean;
}

export const aboutState = (p: ProductDetail | null, food: boolean): AboutState => ({
  food: food || !!p?.diet || !!p?.ingredients?.length,
  diet: p?.diet ?? null,
  ingredients: p?.ingredients ?? [],
  specs: p?.specs ?? [],
  disclaimer: p?.disclaimer ?? "",
  unit: SELL_UNITS.find((u) => u === p?.unit) ?? null,
  noReturns: p?.noReturns ?? false,
});

const filled = (specs: Spec[]) => specs.filter((s) => s.name.trim() || s.value.trim());

/** What stops it being saved, or null. */
export function aboutProblem(a: AboutState): string | null {
  const specs = filled(a.specs);
  if (specs.some((s) => !s.name.trim() || !s.value.trim())) return "Give each detail a name and a value, or remove it.";
  const names = specs.map((s) => s.name.trim().toLowerCase());
  return new Set(names).size !== names.length ? "Each detail needs its own name." : null;
}

export const aboutBody = (a: AboutState): Required<ProductAboutInput> => ({
  diet: a.food ? a.diet : null,
  ingredients: a.food ? a.ingredients : [],
  specs: filled(a.specs).map((s) => ({ name: s.name.trim(), value: s.value.trim() })),
  disclaimer: a.disclaimer.trim() || null,
  unit: a.unit,
  noReturns: a.noReturns,
});

let loaded: Promise<ProductStarters> | null = null;
/** The ready-made lists, loaded once a visit when they're needed. */
function useStarters(enabled: boolean): ProductStarters | null {
  const [lists, setLists] = useState<ProductStarters | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    loaded ??= productStarters().catch((err: unknown) => {
      loaded = null;
      throw err;
    });
    loaded.then(
      (l) => live && setLists(l),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [enabled]);
  return lists;
}

/** Sweets, bakery items and groceries to start from: fills in the name, veg or non-veg and ingredients. */
export function StarterPicker({ onPick }: { onPick: (item: Starter) => void }) {
  const lists = useStarters(true);
  const id = useId();
  if (!lists) return null;
  return (
    <div className={vendor.field}>
      <label className={vendor.label} htmlFor={id}>
        Start from a list (optional)
      </label>
      <select
        id={id}
        className={vendor.select}
        value=""
        onChange={(e) => {
          const [g, i] = e.target.value.split("|").map(Number);
          const item = lists.groups[g!]?.items[i!];
          if (item) onPick(item);
        }}
      >
        <option value="">Choose a sweet, bakery item or grocery</option>
        {lists.groups.map((g, gi) => (
          <optgroup key={g.key} label={g.label}>
            {g.items.map((item, i) => (
              <option key={item.title} value={`${gi}|${i}`}>
                {item.title}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <span className={order.faint}>It fills in the name, veg or non-veg and the ingredients. Check them, then add your price and stock.</span>
    </div>
  );
}

/** Veg or non-veg, ingredients, details such as length, a note for customers, and whether it can be returned. */
export function ProductAbout({ value, onChange, always, problem }: { value: AboutState; onChange: (next: AboutState) => void; always?: boolean; problem?: string | null }) {
  const [text, setText] = useState("");
  const lists = useStarters(value.food);
  const listId = useId();
  const set = (patch: Partial<AboutState>) => onChange({ ...value, ...patch });
  const add = () => {
    const next = [...value.ingredients];
    for (const raw of text.split(",")) {
      const one = raw.trim().slice(0, 60);
      if (one && next.length < MAX_INGREDIENTS && !next.some((x) => x.toLowerCase() === one.toLowerCase())) next.push(one);
    }
    set({ ingredients: next });
    setText("");
  };
  const setSpec = (at: number, patch: Partial<Spec>) => set({ specs: value.specs.map((s, i) => (i === at ? { ...s, ...patch } : s)) });

  return (
    <>
      {!always && (
        <div className={vendor.switches}>
          <Switch checked={value.food} onChange={(food) => set({ food })} description="Adds veg or non-veg and the ingredients.">
            It’s food or drink
          </Switch>
        </div>
      )}
      {value.food && (
        <>
          <fieldset className={styles.picker}>
            <legend className={order.label}>Veg or non-veg</legend>
            <div className={styles.values}>
              {DIETS.map((d) => (
                <button key={d} type="button" className={styles.value} aria-pressed={value.diet === d} onClick={() => set({ diet: value.diet === d ? null : d })}>
                  <DietMark diet={d} word />
                </button>
              ))}
            </div>
          </fieldset>
          {value.ingredients.length > 0 && (
            <div className={styles.chips}>
              {value.ingredients.map((x) => (
                <button key={x} type="button" className={styles.chip} aria-label={`Remove ${x}`} onClick={() => set({ ingredients: value.ingredients.filter((y) => y !== x) })}>
                  {x}
                  <Icon name="close" size={14} />
                </button>
              ))}
            </div>
          )}
          {value.ingredients.length < MAX_INGREDIENTS && (
            <div className={vendor.inline}>
              <Input
                label="Ingredients (optional)"
                value={text}
                list={listId}
                placeholder="Choose or type one"
                hint="Separate with commas to add several."
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  add();
                }}
              />
              <datalist id={listId}>
                {lists?.ingredients.map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
              <Button variant="secondary" disabled={!text.trim()} onClick={add}>
                Add
              </Button>
            </div>
          )}
        </>
      )}

      <h2 className={vendor.overline}>Details (optional)</h2>
      <p className={order.small}>Quality, size and anything else to know, such as Length: 40 cm or Shelf life: 15 days.</p>
      {value.specs.map((s, i) => (
        <div key={i} className={vendor.inline}>
          <Input label="Detail" value={s.name} maxLength={40} placeholder="Length" onChange={(e) => setSpec(i, { name: e.target.value })} />
          <Input label="Value" value={s.value} maxLength={120} placeholder="40 cm" onChange={(e) => setSpec(i, { value: e.target.value })} />
          <Button variant="ghost" icon={<Icon name="trash" size={16} />} aria-label={`Remove ${s.name || "this detail"}`} onClick={() => set({ specs: value.specs.filter((_, j) => j !== i) })} />
        </div>
      ))}
      {value.specs.length < MAX_SPECS && (
        <div>
          <Button variant="secondary" icon={<Icon name="plus" size={16} />} onClick={() => set({ specs: [...value.specs, { name: "", value: "" }] })}>
            Add a detail
          </Button>
        </div>
      )}
      {problem && (
        <p className={vendor.error} role="alert">
          {problem}
        </p>
      )}
      <TextArea label="Disclaimer (optional)" value={value.disclaimer} onChange={(disclaimer) => set({ disclaimer })} max={DISCLAIMER_MAX} placeholder="Contains nuts. Colour may differ a little from the photo." />
      <div className={vendor.switches}>
        <Switch
          checked={value.noReturns}
          onChange={(noReturns) => set({ noReturns })}
          description="Customers see this before they buy. Wrong or damaged items still go to Ruxstar support."
        >
          This product can’t be returned
        </Switch>
      </div>
    </>
  );
}
