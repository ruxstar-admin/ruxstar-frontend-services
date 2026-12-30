import { money } from "@/lib/api/shops";
import type { StoreModule } from "@/lib/api/store";
import type {
  ChosenOption,
  DeliverySlot,
  DeskOrder,
  MoveTo,
  OrderLine,
  Payout,
  ProductOption,
  ProductStatus,
  ReturnReason,
  StoreOrder,
  StoreOrderStatus,
  StoreSetup,
  Variant,
} from "@/lib/api/store-types";

/** Same words as the app. Local shops are the `shop` module; the website calls them stores in code to keep them apart from print shops. */

export type { StoreModule };

/** Where each module's pages are, and what its customers call the business. Grocery stores share the shops' screens. */
export interface StoreKind {
  module: StoreModule;
  /** "shop", "store". */
  word: string;
  store: (id: string) => string;
  product: (id: string) => string;
  cart: string;
  checkout: string;
  orders: string;
  order: (id: string) => string;
  /** Where the payment page sends the customer back to, before the order id. */
  returnTo: string;
  find: string;
  desk: string;
  deskStore: (id: string) => string;
  deskOrder: (id: string) => string;
  deskProducts: (id: string) => string;
  setup: (businessId: string) => string;
  adminStores: string;
  adminProducts: string;
  adminOrders: string;
  /** Team permissions start with it: "store.move", "grocery.move". */
  permission: "store" | "grocery";
}
export const STORE_KIND: Record<StoreModule, StoreKind> = {
  shop: {
    module: "shop",
    word: "shop",
    store: (id) => `/shops/${id}`,
    product: (id) => `/products/${id}`,
    cart: "/cart",
    checkout: "/cart/checkout",
    orders: "/orders?tab=shops",
    order: (id) => `/orders/shop/${id}`,
    returnTo: "/orders/shop",
    find: "/discover?category=shop",
    desk: "/store",
    deskStore: (id) => `/store/${id}`,
    deskOrder: (id) => `/store/orders/${id}`,
    deskProducts: (id) => `/store/${id}/products`,
    setup: (id) => `/vendor/businesses/${id}/store`,
    adminStores: "/admin/stores",
    adminProducts: "/admin/store-products",
    adminOrders: "/admin/store-orders",
    permission: "store",
  },
  grocery: {
    module: "grocery",
    word: "store",
    store: (id) => `/grocery/${id}`,
    product: (id) => `/grocery/products/${id}`,
    cart: "/grocery/cart",
    checkout: "/grocery/cart/checkout",
    orders: "/orders?tab=grocery",
    order: (id) => `/orders/grocery/${id}`,
    returnTo: "/orders/grocery",
    find: "/discover?category=grocery",
    desk: "/desk/grocery",
    deskStore: (id) => `/desk/grocery/${id}`,
    deskOrder: (id) => `/desk/grocery/orders/${id}`,
    deskProducts: (id) => `/desk/grocery/${id}/products`,
    setup: (id) => `/vendor/businesses/${id}/grocery`,
    adminStores: "/admin/grocery-stores",
    adminProducts: "/admin/grocery-products",
    adminOrders: "/admin/grocery-orders",
    permission: "grocery",
  },
};

export const STORE_TYPE_LABEL: Record<string, string> = {
  clothing: "Clothing",
  electronics: "Electronics",
  grocery: "Grocery",
  gifts: "Gifts",
  bakery: "Bakery",
  general_store: "General store",
};
export const GROCERY_TYPE_LABEL: Record<string, string> = {
  supermarket: "Supermarket",
  kirana: "Kirana store",
  fruits_vegetables: "Fruits & vegetables",
  dairy: "Dairy",
};
/** The Shopping page's price choices, in paise. Same on the website and the app. */
export const PRICE_RANGES: Record<string, { label: string; priceMin?: number; priceMax?: number }> = {
  under200: { label: "Under ₹200", priceMax: 19_999 },
  to500: { label: "₹200 to ₹500", priceMin: 20_000, priceMax: 50_000 },
  to1000: { label: "₹500 to ₹1,000", priceMin: 50_000, priceMax: 100_000 },
  over1000: { label: "Over ₹1,000", priceMin: 100_001 },
};
export const priceRange = (key: string) => {
  const { priceMin, priceMax } = PRICE_RANGES[key] ?? {};
  return { ...(priceMin !== undefined ? { priceMin } : {}), ...(priceMax !== undefined ? { priceMax } : {}) };
};
export const storeTypeLabel = (type: string) => STORE_TYPE_LABEL[type] ?? GROCERY_TYPE_LABEL[type] ?? "Shop";

export const STATUS: Record<StoreOrderStatus, { label: string; tone: "neutral" | "solid" | "success" | "warning" | "danger" }> = {
  awaiting_payment: { label: "Waiting for payment", tone: "warning" },
  paid: { label: "Waiting for the shop", tone: "solid" },
  accepted: { label: "Accepted", tone: "solid" },
  packed: { label: "Packed", tone: "solid" },
  out_for_delivery: { label: "Out for delivery", tone: "solid" },
  ready_for_pickup: { label: "Ready for pickup", tone: "solid" },
  delivered: { label: "Delivered", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};
/** The shop's words for the same steps. */
export const DESK_STATUS: Record<StoreOrderStatus, { label: string; tone: "neutral" | "solid" | "success" | "warning" | "danger" }> = {
  ...STATUS,
  awaiting_payment: { label: "Not paid", tone: "warning" },
  paid: { label: "New", tone: "warning" },
};
/** The customer's words, with the module's name for the business. */
export const statusOf = (module: StoreModule): typeof STATUS =>
  module === "grocery" ? { ...STATUS, paid: { label: "Waiting for the store", tone: "solid" } } : STATUS;

export const MOVE_ACTION: Record<MoveTo, string> = {
  accepted: "Accept order",
  packed: "Mark packed",
  out_for_delivery: "Out for delivery",
  ready_for_pickup: "Ready for pickup",
  delivered: "Mark delivered",
};
/** For pickup orders, "delivered" is handing it over at the counter. */
export const moveAction = (to: MoveTo, method: "delivery" | "pickup") => (to === "delivered" && method === "pickup" ? "Picked up" : MOVE_ACTION[to]);
export const isMove = (s: StoreOrderStatus): s is MoveTo => s === "accepted" || s === "packed" || s === "out_for_delivery" || s === "ready_for_pickup" || s === "delivered";

export const RETURN_REASON: Record<ReturnReason, string> = {
  wrong_item: "Wrong item sent",
  damaged: "Arrived damaged",
  not_as_described: "Not as described",
  changed_mind: "Changed my mind",
  other: "Something else",
};
export const RETURN_REASONS = Object.keys(RETURN_REASON) as ReturnReason[];
/** The shop pays the trip back for these; otherwise one delivery fee comes off the refund. */
export const shopPaysTrip = (reason: ReturnReason) => reason === "wrong_item" || reason === "damaged";

export const RETURN_STATUS = {
  requested: { label: "Return asked", tone: "warning" },
  approved: { label: "Return accepted", tone: "solid" },
  rejected: { label: "Return turned down", tone: "danger" },
  refunded: { label: "Refunded", tone: "success" },
} as const;

export const PAYOUT_LABEL: Record<Payout, string> = {
  none: "Nothing to pay out",
  waiting: "Paid out after the return window",
  return: "On hold: a return is open",
  released: "Paid out",
};

export const PRODUCT_STATUS: Record<ProductStatus, { label: string; tone: "neutral" | "success" | "danger" }> = {
  live: { label: "On sale", tone: "success" },
  hidden: { label: "Off sale", tone: "neutral" },
  removed: { label: "Taken down", tone: "danger" },
};

export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

/** "₹499", with the MRP struck when it is higher. */
export const discountPercent = (price: number, mrp: number | null) => (mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

/** "Only 2 left" for 1–3, "Sold out" at 0, nothing otherwise. */
export const LOW_STOCK = 3;
export const stockLine = (stock: number) => (stock <= 0 ? "Sold out" : stock <= LOW_STOCK ? `Only ${stock} left` : null);

/** "Size M · Colour Blue". */
export const optionsText = (options: ChosenOption[]) => options.map((o) => `${o.name} ${o.value}`).join(" · ");

export const variantOptions = (options: ProductOption[], variant: Pick<Variant, "values">): ChosenOption[] =>
  options.map((o, i) => ({ name: o.name, value: variant.values[i] ?? "" }));

export const variantKey = (values: readonly string[]) => values.join("\u0000");

export const findVariant = (variants: Variant[], values: readonly (string | null)[]) =>
  values.some((v) => v === null) ? undefined : variants.find((v) => variantKey(v.values) === variantKey(values as string[]));

/**
 * Whether `value` of option `index` can be picked, given what is picked on the other options: some variant with that value,
 * matching the others where they're picked, has stock.
 */
export function valueInStock(variants: Variant[], picked: readonly (string | null)[], index: number, value: string): boolean {
  return variants.some((v) => v.stock > 0 && v.values[index] === value && picked.every((p, i) => i === index || p === null || v.values[i] === p));
}
/** Sold at all, in stock or not. */
export const valueSold = (variants: Variant[], picked: readonly (string | null)[], index: number, value: string) =>
  variants.some((v) => v.values[index] === value && picked.every((p, i) => i === index || p === null || v.values[i] === p));

/** "Delivery · Pickup", what a shop offers. */
export function methodsLine(s: { delivery: boolean; pickup: boolean }): string {
  if (s.delivery && s.pickup) return "Delivery or pickup";
  return s.delivery ? "Delivery" : s.pickup ? "Pickup only" : "Not taking orders";
}

/** "Free delivery", "₹40 delivery", "₹30 + ₹8 a km after 2 km". */
export function feeLine(fee: StoreSetup["deliveryFee"]): string {
  if (!fee.base && !fee.perKm) return "Free delivery";
  if (!fee.perKm) return `${money(fee.base)} delivery`;
  const after = fee.includedKm ? ` after ${fee.includedKm} km` : "";
  return `${fee.base ? `${money(fee.base)} + ` : ""}${money(fee.perKm)} a km${after}`;
}

export function deliveryAreaLine(setup: StoreSetup, city: string): string {
  return setup.radiusKm ? `Within ${setup.radiusKm} km in ${city}` : `Anywhere in ${city}`;
}

const DAY_MS = 24 * 60 * 60_000;
export const momentText = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
export const dayText = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
/** "in 2 days", "in 5 hours", for the return window. */
export function leftText(until: string, now = Date.now()): string {
  const ms = Date.parse(until) - now;
  if (ms <= 0) return "closed";
  if (ms >= DAY_MS) return `${plural(Math.floor(ms / DAY_MS), "day")} left`;
  const hours = Math.floor(ms / 3_600_000);
  return hours >= 1 ? `${plural(hours, "hour")} left` : "under an hour left";
}

export function directionsUrl(place: { name: string; address: string; point: { lat: number; lng: number } | null }) {
  const query = place.point ? `${place.point.lat},${place.point.lng}` : `${place.name}, ${place.address}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export const itemsText = (lines: Pick<OrderLine, "quantity">[]) => plural(lines.reduce((s, l) => s + l.quantity, 0), "item");
/** "Kurta · Size M" for one line; "Kurta and 2 more" for several. */
export function linesTitle(lines: Pick<OrderLine, "title">[]): string {
  if (!lines.length) return "Order";
  return lines.length === 1 ? lines[0]!.title : `${lines[0]!.title} and ${lines.length - 1} more`;
}

export type StepState = "done" | "now" | "todo" | "problem";
export interface TimelineStep {
  title: string;
  detail?: string | null;
  state: StepState;
}

/** Where an order is: paid, accepted, packed, on its way or ready, delivered, and the return window after. */
export function orderTimeline(
  o: Pick<StoreOrder | DeskOrder, "status" | "method" | "timeline" | "deliveredAt" | "returnUntil" | "return" | "acceptBy">,
  forShop = false,
  now = Date.now(),
  word = "shop",
): TimelineStep[] {
  const at = (s: StoreOrderStatus) => o.timeline.find((t) => t.status === s)?.at ?? null;
  const pickup = o.method === "pickup";
  const path: StoreOrderStatus[] = ["paid", "accepted", "packed", pickup ? "ready_for_pickup" : "out_for_delivery", "delivered"];
  const reached = path.indexOf(o.status);
  const titles: Record<string, string> = {
    paid: "Paid",
    accepted: forShop ? "Accepted" : `The ${word} accepted it`,
    packed: "Packed",
    out_for_delivery: "On its way",
    ready_for_pickup: "Ready to collect",
    delivered: pickup ? "Picked up" : "Delivered",
  };
  const steps: TimelineStep[] = path.map((s, i) => {
    const when = at(s);
    const done = i <= reached;
    const next = i === reached + 1;
    let detail: string | null = when ? momentText(when) : null;
    if (!done && next && s === "accepted" && o.acceptBy) detail = forShop ? `Accept by ${momentText(o.acceptBy)} or it’s refunded` : `The ${word} has until ${momentText(o.acceptBy)}`;
    return { title: titles[s]!, detail, state: done ? "done" : next ? "now" : "todo" };
  });
  if (o.status === "delivered" && o.returnUntil) {
    const open = Date.parse(o.returnUntil) > now;
    if (o.return) {
      const word = RETURN_STATUS[o.return.status];
      steps.push({ title: word.label, detail: momentText(o.return.decision?.at ?? o.return.requestedAt), state: o.return.status === "refunded" ? "done" : o.return.status === "rejected" ? "problem" : "now" });
    } else {
      steps.push({ title: open ? "Return window open" : "Return window closed", detail: open ? `Until ${momentText(o.returnUntil)}` : null, state: open ? "now" : "done" });
    }
  }
  return steps;
}

export function cancelledLine(o: Pick<StoreOrder, "cancellation">, forShop = false, word = "shop"): string {
  const c = o.cancellation;
  if (!c) return "Cancelled";
  const by =
    c.by === "customer"
      ? forShop
        ? "Cancelled by the customer"
        : "You cancelled"
      : c.by === "vendor" || c.by === "staff"
        ? forShop
          ? `Cancelled by your ${word}`
          : `Cancelled by the ${word}`
        : c.by === "system"
          ? "Cancelled automatically"
          : "Cancelled by Ruxstar";
  return `${by} · ${momentText(c.at)}`;
}

/** The paise a price field holds, or null when it isn't a price. */
export function paiseOfText(text: string): number | null {
  const t = text.trim();
  if (!t || !/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}
export const rupeesOf = (paise: number | null | undefined) => (paise == null ? "" : String(paise / 100));

// Grocery: packs, fresh food and delivery windows.

export const PACK_UNITS = [
  { key: "g", label: "g" },
  { key: "kg", label: "kg" },
  { key: "ml", label: "ml" },
  { key: "l", label: "L" },
  { key: "pc", label: "pieces" },
] as const;

/** Fresh food can't be returned. */
export const PERISHABLE_LABEL = "Fresh";
export const PERISHABLE_NOTE = "Fresh and perishable: it can’t be returned.";

/** "7 am", "7:30 pm", "12 noon" from "HH:MM". */
export function clockText(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  if (h === 12 && m === 0) return "12 noon";
  if (h === 0 && m === 0) return "midnight";
  const hour = h % 12 || 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}
export const windowText = (start: string, end: string) => `${clockText(start)} – ${clockText(end)}`;

/** "Today", "Tomorrow", or "Wed 14 Jan", for a store's `YYYY-MM-DD` day. */
export function slotDayText(date: string, now = Date.now()): string {
  const ist = (ms: number) => new Date(ms + 330 * 60_000).toISOString().slice(0, 10);
  if (date === ist(now)) return "Today";
  if (date === ist(now + DAY_MS)) return "Tomorrow";
  return new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

/** "Delivery Wed 14 Jan, 7 am – 9 am", or "As soon as possible". */
export const slotText = (slot: DeliverySlot) => (slot.kind === "asap" ? "As soon as possible" : `${slotDayText(slot.date)}, ${windowText(slot.start, slot.end)}`);

/** Sunday first, as the API counts days. */
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** "30 minutes", "1 hour", "1 hour 30 minutes", "1 day". */
export function minutesText(minutes: number): string {
  if (minutes >= 24 * 60 && minutes % (24 * 60) === 0) return plural(minutes / (24 * 60), "day");
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? plural(h, "hour") : null, m || !h ? plural(m, "minute") : null].filter(Boolean).join(" ");
}

/** "1 kg", "Pack of 6": a pack's words when the API sends none. */
export const packText = (quantity: number, unit: string) => (unit === "pc" ? (quantity === 1 ? "1 piece" : `Pack of ${quantity}`) : `${quantity} ${unit === "l" ? "L" : unit}`);
