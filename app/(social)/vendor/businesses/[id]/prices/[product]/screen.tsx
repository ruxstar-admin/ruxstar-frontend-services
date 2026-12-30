"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink, Icon, Input } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { OPTION_LABELS } from "@/lib/api/shops";
import { offeredValues, paiseOf, rupeesText, shopDesk, vendorCatalog, type Business, type PodProductInfo } from "@/lib/api/vendor";
import { keepTyped, numberError } from "@/lib/numbers";
import styles from "@/components/vendor/vendor.module.css";

const extraKey = (option: string, value: string) => `${option}|${value}`;

interface TierRow {
  /** Stable across removals, for React keys. */
  key: number;
  from: string;
  price: string;
}

type Errors = Partial<Record<"base" | "page" | "bw" | "color" | "minQuantity" | "turnaround" | "weight" | "tiers" | "extras", string>>;

let nextTierKey = 0;

function Form({
  id,
  team,
  business,
  info,
  maxTiers,
  maxDays,
}: {
  id: string;
  team: boolean;
  business: Business;
  info: PodProductInfo;
  maxTiers: number;
  maxDays: number;
}) {
  const router = useRouter();
  const onSignedOut = useOnSignedOut();
  const current = business.pod?.prices.find((p) => p.product === info.id);
  const perPage = info.pricing === "per_page";
  const unit = perPage ? "page" : "unit";
  const [base, setBase] = useState(rupeesText(current?.basePrice));
  const [bw, setBw] = useState(rupeesText(current?.bw));
  const [color, setColor] = useState(rupeesText(current?.color));
  const [minQuantity, setMinQuantity] = useState(String(current?.minQuantity ?? info.minQuantity));
  const [turnaround, setTurnaround] = useState(current?.turnaroundDays == null ? "" : String(current.turnaroundDays));
  const [weight, setWeight] = useState(current?.unitGrams ? String(current.unitGrams) : "");
  const [extras, setExtras] = useState<Record<string, string>>(() =>
    Object.fromEntries((current?.extras ?? []).map((e) => [extraKey(e.option, e.value), rupeesText(e.price)])),
  );
  const [offered, setOffered] = useState<Record<string, string[]>>(() => Object.fromEntries(info.options.map((o) => [o.option, offeredValues(o, current)])));
  const offer = (option: string, values: string[]) => setOffered((now) => ({ ...now, [option]: values }));
  const [tiers, setTiers] = useState<TierRow[]>(() => (current?.tiers ?? []).map((t) => ({ key: nextTierKey++, from: String(t.from), price: rupeesText(t.unitPrice) })));
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const moneyProblem = (text: string) => (text.trim() ? numberError(text, "rupees", { min: 0.01 }) : undefined);
  const typed = (): Errors => {
    const e: Errors = {};
    if (perPage) {
      const bwProblem = moneyProblem(bw);
      const colorProblem = moneyProblem(color);
      if (bwProblem) e.bw = bwProblem;
      if (colorProblem) e.color = colorProblem;
    } else {
      const baseProblem = moneyProblem(base);
      if (baseProblem) e.base = baseProblem;
    }
    if (minQuantity.trim()) {
      const problem = numberError(minQuantity, "whole", { min: 1 });
      if (problem) e.minQuantity = problem === "Enter at least 1" ? `Enter at least 1 ${unit}.` : problem;
    }
    if (turnaround.trim()) {
      const problem = numberError(turnaround, "whole", { allowBlank: true, min: 0, max: maxDays });
      if (problem) e.turnaround = problem.startsWith("At most") ? `At most ${maxDays} days.` : problem;
    }
    const weightProblem = numberError(weight, "whole", { allowBlank: true, min: 1, max: 30_000 });
    if (weightProblem) e.weight = weightProblem;
    if (tiers.some((t) => (t.from.trim() && numberError(t.from, "whole", { min: 2 })) || (t.price.trim() && numberError(t.price, "rupees", { min: 0.01 })))) {
      e.tiers = `Each bulk price needs a whole quantity of 2 or more and a price per ${unit}.`;
    }
    if (Object.values(extras).some((text) => text.trim() && numberError(text, "rupees", { min: 0 }))) e.extras = "Enter an extra as rupees, such as 1.50.";
    return e;
  };

  const check = (): Errors => {
    const e = typed();
    if (perPage) {
      if (!e.bw && !e.color && !(paiseOf(bw) ?? 0) && !(paiseOf(color) ?? 0)) e.page = "Set a black & white or a colour price per page.";
    } else if (!e.base && !(paiseOf(base) ?? 0)) e.base = `Enter the price for one ${unit}.`;
    if (!e.minQuantity && (!Number.isInteger(Number(minQuantity)) || Number(minQuantity) < 1)) e.minQuantity = `Enter at least 1 ${unit}.`;
    if (!e.turnaround && turnaround && Number(turnaround) > maxDays) e.turnaround = `At most ${maxDays} days.`;
    const froms = tiers.map((t) => Number(t.from));
    if (!e.tiers && tiers.some((t) => Number(t.from) < 2 || !(paiseOf(t.price) ?? 0))) e.tiers = `Each bulk price needs a quantity of 2 or more and a price per ${unit}.`;
    else if (!e.tiers && new Set(froms).size !== froms.length) e.tiers = "Each bulk price needs a different quantity.";
    return e;
  };

  const save = async () => {
    const found = check();
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    const needs = perPage ? "paperSize" : "size";
    if (offered[needs] && !offered[needs].length) {
      setFailure("Offer at least one size.");
      return;
    }
    const extraList = Object.entries(extras).flatMap(([key, text]) => {
      const price = paiseOf(text);
      if (!price || price < 0) return [];
      const [option, value] = key.split("|") as [string, string];
      return [{ option, value, price }];
    });
    setSaving(true);
    try {
      const desk = shopDesk(team);
      await desk.updatePod(id, {
        prices: [
          {
            product: info.id,
            minQuantity: Number(minQuantity),
            turnaroundDays: turnaround ? Number(turnaround) : null,
            ...(perPage ? { bw: paiseOf(bw), color: paiseOf(color) } : { basePrice: paiseOf(base) }),
            extras: extraList,
            offered: info.options.map(({ option }) => ({ option, values: offered[option] })),
            tiers: tiers.map((t) => ({ from: Number(t.from), unitPrice: paiseOf(t.price)! })),
            unitGrams: weight.trim() ? Number(weight) : null,
          },
        ],
      });
      router.push(`${desk.home(id)}/prices`);
    } catch (err) {
      setSaving(false);
      if (!onSignedOut(err)) setFailure(formError(err).message);
    }
  };

  const rupees = (label: string, value: string, set: (v: string) => void, error?: string, hint?: string) => (
    <Input
      label={label}
      value={value}
      onChange={(e) => {
        set(keepTyped(e.target.value));
        setErrors({});
      }}
      prefix="₹"
      inputMode="decimal"
      placeholder="0"
      error={error}
      hint={hint}
    />
  );

  const setTier = (key: number, changes: Partial<TierRow>) => setTiers((list) => list.map((t) => (t.key === key ? { ...t, ...changes } : t)));
  const live = typed();

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p className={styles.intro}>{info.description}</p>

      {perPage ? (
        <div className={styles.pair} data-even>
          {rupees("Black & white, per page", bw, setBw, live.bw ?? errors.page)}
          {rupees("Colour, per page", color, setColor, live.color, "Leave one empty if you print only the other.")}
        </div>
      ) : (
        rupees(`Price per ${unit}`, base, setBase, live.base ?? errors.base, "Before any extras below.")
      )}

      <div className={styles.pair} data-even>
        <Input
          label={`Minimum ${unit}s`}
          value={minQuantity}
          onChange={(e) => setMinQuantity(keepTyped(e.target.value, 8))}
          inputMode="decimal"
          error={live.minQuantity ?? errors.minQuantity}
        />
        <Input
          label="Ready in (days)"
          value={turnaround}
          onChange={(e) => setTurnaround(keepTyped(e.target.value, 4))}
          inputMode="decimal"
          placeholder={String(business.pod?.turnaroundDays ?? 3)}
          hint="Empty uses your usual time."
          error={live.turnaround ?? errors.turnaround}
        />
      </div>

      <Input
        label={`Packed weight per ${unit} (grams)`}
        value={weight}
        onChange={(e) => setWeight(keepTyped(e.target.value, 6))}
        inputMode="decimal"
        placeholder="Optional"
        hint="On Automatic, customers outside Ruxstar's delivery area can then choose a courier, and pay for it. If the parcel is heavier than this, you pay the difference."
        error={live.weight}
      />

      {info.options.map(({ option, values }) => (
        <section key={option} className={styles.form}>
          <div>
            <h2 className={styles.overline}>{OPTION_LABELS[option] ?? option}</h2>
            <p className={styles.faint}>{`Tick what you offer. An extra is added to each ${unit}; leave it empty for no extra charge.`}</p>
            <button type="button" className={styles.link} onClick={() => offer(option, offered[option].length === values.length ? values.filter((v) => v === "None") : values)}>
              {offered[option].length === values.length ? "Clear all" : "Offer all"}
            </button>
          </div>
          <div className={styles.extras}>
            {values.map((value) => (
              <div key={value} className={styles.extra}>
                <label className={styles.agree}>
                  <input
                    type="checkbox"
                    checked={offered[option].includes(value) || value === "None"}
                    disabled={value === "None"}
                    onChange={(e) => offer(option, e.target.checked ? values.filter((v) => v === value || offered[option].includes(v)) : offered[option].filter((v) => v !== value))}
                  />
                  <span>{value}</span>
                </label>
                <Input
                  label={`Extra for ${value}`}
                  className={styles.bare}
                  value={extras[extraKey(option, value)] ?? ""}
                  onChange={(e) => setExtras((x) => ({ ...x, [extraKey(option, value)]: keepTyped(e.target.value) }))}
                  error={extras[extraKey(option, value)]?.trim() ? numberError(extras[extraKey(option, value)] ?? "", "rupees", { min: 0 }) : undefined}
                  disabled={!offered[option].includes(value) && value !== "None"}
                  prefix="+₹"
                  inputMode="decimal"
                  placeholder="0"
                />
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className={styles.form}>
        <div>
          <h2 className={styles.overline}>Bulk prices</h2>
          <p className={styles.faint}>{`A lower price per ${unit} from a quantity, such as ₹180 each from 50.`}</p>
        </div>
        {tiers.map((tier) => (
          <div key={tier.key} className={styles.tier}>
            <Input label={`From (${unit}s)`} value={tier.from} onChange={(e) => setTier(tier.key, { from: keepTyped(e.target.value, 8) })} inputMode="decimal" error={tier.from.trim() ? numberError(tier.from, "whole", { min: 2 }) : undefined} />
            <Input label={`Price per ${unit}`} value={tier.price} onChange={(e) => setTier(tier.key, { price: keepTyped(e.target.value) })} prefix="₹" inputMode="decimal" error={tier.price.trim() ? numberError(tier.price, "rupees", { min: 0.01 }) : undefined} />
            <button type="button" className={styles.iconButton} aria-label="Remove this bulk price" onClick={() => setTiers((list) => list.filter((t) => t.key !== tier.key))}>
              <Icon name="trash" size={18} />
            </button>
          </div>
        ))}
        {(live.tiers ?? errors.tiers) && (
          <p className={styles.error} role="alert">
            {live.tiers ?? errors.tiers}
          </p>
        )}
        {tiers.length < maxTiers && (
          <div>
            <button type="button" className={styles.link} onClick={() => setTiers((list) => [...list, { key: nextTierKey++, from: "", price: "" }])}>
              Add a bulk price
            </button>
          </div>
        )}
      </section>

      {failure && (
        <p className={styles.error} role="alert">
          {failure}
        </p>
      )}
      <div>
        <Button type="submit" size="lg" loading={saving}>
          Save prices
        </Button>
      </div>
    </form>
  );
}

/** Prices for one print product: per unit (or per page for documents), extras by option and bulk tiers. Same as the app. `team` opens it from Work. */
export function PodPriceScreen({ id, product, team = false }: { id: string; product: string; team?: boolean }) {
  const home = shopDesk(team).home(id);
  const business = useLoad(() => shopDesk(team).get(id), id);
  const catalog = useLoad(() => vendorCatalog());
  const error = business.error ?? catalog.error;
  if (error && !(business.data && catalog.data)) {
    return (
      <Failed
        error={error}
        onRetry={() => {
          if (business.error) business.reload();
          if (catalog.error) catalog.reload();
        }}
      />
    );
  }
  if (!business.data || !catalog.data) return <Loading rows={5} />;
  const info = catalog.data.podProducts.find((p) => p.id === product);
  const ours = !!info && !!business.data.pod?.products.includes(info.id);

  return (
    <div className={styles.page}>
      <Back href={`${home}/prices`}>Prices</Back>
      <h1 className={styles.title}>{info?.label ?? "Prices"}</h1>
      {ours ? (
        <Form id={id} team={team} business={business.data} info={info!} maxTiers={catalog.data.limits.tiers} maxDays={catalog.data.limits.turnaroundDays} />
      ) : (
        <Empty title={team ? "Not one of the shop's products" : "Not one of your products"}>
          <p>Add it under Products & delivery first.</p>
          <ButtonLink href={`${home}/products`} variant="secondary">
            Products & delivery
          </ButtonLink>
        </Empty>
      )}
    </div>
  );
}
