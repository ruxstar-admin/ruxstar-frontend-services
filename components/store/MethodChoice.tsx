import { Icon } from "@/components/ui";
import type { Method, StoreDetail } from "@/lib/api/store";
import { deliveryAreaLine, feeLine } from "@/lib/store";
import styles from "@/components/shop/order.module.css";
import store from "./store.module.css";

/** Delivery or pickup, whichever the store offers, with the fee and area or where to collect. */
export function MethodChoice({
  shop,
  method,
  onChange,
  word,
}: {
  shop: Pick<StoreDetail, "setup" | "city" | "address">;
  method: Method;
  onChange: (m: Method) => void;
  word: string;
}) {
  const { setup } = shop;
  const choices: { key: Method; title: string; detail: string; icon: "truck" | "store" }[] = [
    ...(setup.delivery
      ? [
          {
            key: "delivery" as const,
            title: "Delivery",
            detail: `${feeLine(setup.deliveryFee)} · ${deliveryAreaLine(setup, shop.city)}. The ${word}’s team or a Ruxstar partner brings it.`,
            icon: "truck" as const,
          },
        ]
      : []),
    ...(setup.pickup ? [{ key: "pickup" as const, title: `Pick up from the ${word}`, detail: `Free · ${shop.address}`, icon: "store" as const }] : []),
  ];
  return (
    <fieldset className={store.methods}>
      <legend className={styles.overline}>How you get it</legend>
      {choices.map((c) => (
        <label key={c.key} className={store.method} data-on={method === c.key || undefined}>
          <input type="radio" name="method" value={c.key} checked={method === c.key} onChange={() => onChange(c.key)} />
          <Icon name={c.icon} size={20} />
          <span className={store.methodText}>
            <strong>{c.title}</strong>
            <span className={styles.small}>{c.detail}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
