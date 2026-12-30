/**
 * Local shops' API shapes (the `shop` module), written from the backend's `src/modules/shop/contracts.ts`. Amounts are
 * paise; times are ISO strings. "Store" here keeps them apart from print shops, which the rest of the site calls shops.
 * Grocery stores run on the same engine with the same shapes; their extra fields are optional here, and
 * `grocery-types.ts` checks them against the grocery routes.
 */

import type { InvoiceRef } from "./invoices";
import type { Order, ShopOrder } from "./orders";
import type { paths } from "./schema";

export interface Point {
  lat: number;
  lng: number;
}
export interface Rating {
  average: number | null;
  count: number;
}
export interface StorePhoto {
  url: string;
  width: number;
  height: number;
}
/** Such as Size with S, M, L, in the shop's order. */
export interface ProductOption {
  name: string;
  values: string[];
}
/** hidden: the shop took it off sale. removed: Ruxstar took it down. */
export type ProductStatus = "live" | "hidden" | "removed";
export interface DeliveryFee {
  base: number;
  includedKm: number;
  perKm: number;
}

export interface StoreRules {
  returnDays: number;
  maxOptions: number;
  releaseHours: number;
  holdMinutes: number;
  acceptHours: number;
  maxProducts: number;
  maxVariants: number;
  maxValues: number;
  maxLines: number;
  maxQuantity: number;
}
export interface StoreRulesView extends StoreRules {
  commissionBps: number;
  platformFee: number;
}

// Shops and products, as customers see them.

export interface StoreSetup {
  delivery: boolean;
  pickup: boolean;
  /** Road km it delivers to; null for anywhere in its city. */
  radiusKm: number | null;
  deliveryFee: DeliveryFee;
  minOrder: number;
  /** Takes returns within Ruxstar's return days; false is "No returns". */
  returns: boolean;
  notes: string | null;
}

export interface StoreCard {
  id: string;
  name: string;
  /** clothing, electronics, grocery, gifts, bakery or general_store. */
  type: string;
  photoUrl: string | null;
  city: string;
  area: string | null;
  open: boolean;
  delivery: boolean;
  pickup: boolean;
  returnRule: string;
  rating: Rating;
}
export interface StoreFilters {
  city?: string;
  type?: string;
  q?: string;
}
export interface StoreDetail extends StoreCard {
  description: string | null;
  photos: StorePhoto[];
  phone: string | null;
  address: string;
  point: Point | null;
  setup: StoreSetup;
  /** Days after delivery to ask for a return; null for no returns. */
  returnDays: number | null;
  canOrder: boolean;
  whyNot: string | null;
  /** Live products. */
  products: number;
  /** Grocery stores: delivery windows and as soon as possible. */
  grocery?: GroceryStoreInfo;
}
export interface GroceryStoreInfo {
  /** Takes as-soon-as-possible deliveries. */
  asap: boolean;
  /** Open now, so as soon as possible can be picked now. */
  asapNow: boolean;
  /** Opening hours, "08:00" to "21:00". */
  hours: { from: string; to: string };
  /** A window closes this long before it starts. */
  cutoffMinutes: number;
  /** Delivery windows a week. */
  slots: number;
}

/** Grocery packs: 500 g, 1 L, Pack of 6. */
export type PackUnit = "g" | "kg" | "ml" | "l" | "pc";
export interface Pack {
  quantity: number;
  unit: PackUnit;
  /** "500 g", "1 kg", "Pack of 6". */
  label: string;
}
export interface Variant {
  id: string;
  /** One per option, in the options' order; empty without options. */
  values: string[];
  price: number;
  /** The printed MRP, when given; at least the price. */
  mrp: number | null;
  stock: number;
  sku: string | null;
  /** Grocery: the pack this variant is. */
  pack?: Pack;
  /** Grocery: the price of one kg, litre or piece, to compare packs. */
  perUnit?: { amount: number; per: string };
}
export type Diet = "veg" | "egg" | "non_veg";
/** One size or pack on a product's card, to add it from a list. */
export interface ProductChoice {
  variantId: string;
  options: ChosenOption[];
  price: number;
  mrp: number | null;
  stock: number;
}
export interface Spec {
  name: string;
  value: string;
}
export type SellUnit = "piece" | "kg" | "g" | "litre" | "kilolitre" | "ml" | "pack" | "box" | "dozen" | "pair" | "set" | "metre" | "sq ft";
/** What it's made of and how it's sold, as the product forms send it. */
export interface ProductAboutInput {
  diet?: Diet | null;
  ingredients?: string[];
  specs?: Spec[];
  disclaimer?: string | null;
  unit?: SellUnit | null;
  /** This product can't be returned, whatever the shop's rule. */
  noReturns?: boolean;
}
export interface ProductCard {
  diet?: Diet;
  /** What the price is for, such as kg. */
  unit?: string;
  choices?: ProductChoice[];
  id: string;
  title: string;
  photo: StorePhoto | null;
  business: { id: string; name: string };
  city: string;
  priceFrom: number;
  mrpFrom: number | null;
  inStock: boolean;
  rating: Rating;
  /** Grocery: its aisle, and whether it's fresh food that can't be returned. */
  grocery?: { category: string; perishable: boolean };
}
export interface ProductFilters {
  city?: string;
  shop?: string;
  q?: string;
  inStock?: boolean;
  /** Local shops only: products of one kind of shop. */
  type?: string;
  priceMin?: number;
  priceMax?: number;
  /** Grocery only: an aisle's key. */
  category?: string;
  diet?: Diet;
}
export interface ProductDetail extends ProductCard {
  /** Every photo, the main one first; up to 4. */
  photos?: ({ id: string } & StorePhoto)[];
  ingredients?: string[];
  specs?: Spec[];
  disclaimer?: string | null;
  noReturns?: boolean;
  description: string | null;
  options: ProductOption[];
  /** One per combination sold; a combination missing here isn't sold. */
  variants: Variant[];
  status: ProductStatus;
  canOrder: boolean;
  whyNot: string | null;
  returnRule: string;
  delivery: boolean;
  pickup: boolean;
}

// The cart and checkout. The cart is kept on the device; these price it as it is now.

export interface CartLine {
  productId: string;
  variantId: string;
  quantity: number;
}
export type Method = "delivery" | "pickup";
export interface QuoteInput {
  lines: CartLine[];
  method: Method;
  address?: { line?: string; city?: string; pincode?: string; point?: Point | null };
  code?: string;
}
export interface ChosenOption {
  name: string;
  value: string;
}
export interface QuoteLine {
  productId: string;
  variantId: string;
  title: string;
  options: ChosenOption[];
  unitPrice: number;
  mrp: number | null;
  quantity: number;
  total: number;
  stock: number;
}
export interface CouponOffer {
  code: string;
  fundedBy: "ruxstar" | "vendor";
  label: string;
  terms: string | null;
  discount: number;
  problem: string | null;
}
export interface AppliedCoupon {
  code: string;
  fundedBy: "ruxstar" | "vendor";
  label: string;
}
export interface Quote {
  lines: QuoteLine[];
  items: number;
  delivery: number;
  deliveryKm: number | null;
  platformFee: number;
  discount: number;
  total: number;
  returnRule: string;
  offers: CouponOffer[];
  checked: { code: string; discount: number; problem: string | null } | null;
}
export interface DeliveryAddress {
  name: string;
  phone: string;
  line: string;
  /** Gate, block or landmark. Optional. */
  landmark?: string | null;
  city: string;
  pincode: string;
  point?: Point | null;
}
export interface PlaceInput {
  lines: CartLine[];
  method: Method;
  address?: DeliveryAddress;
  coupon?: string;
  note?: string;
  returnTo: string;
  /** Grocery deliveries: a window from the store's slots, or as soon as possible. */
  slot?: SlotChoice;
}
export type SlotChoice = { kind: "slot"; slotId: string; date: string } | { kind: "asap" };

/** paid: waiting for the shop to accept. delivered also covers picked up from the shop. */
export type StoreOrderStatus = "awaiting_payment" | "paid" | "accepted" | "packed" | "out_for_delivery" | "ready_for_pickup" | "delivered" | "cancelled";
export type Actor = "customer" | "vendor" | "staff" | "system" | "rider";
/** wrong_item and damaged: the shop pays the trip back. Otherwise one delivery fee comes off the refund. */
export type ReturnReason = "wrong_item" | "damaged" | "not_as_described" | "changed_mind" | "other";
export interface ReturnInput {
  reason: ReturnReason;
  note?: string;
  /** What goes back; left out, everything. */
  lines?: { lineId: string; quantity: number }[];
}
export interface OrderLine {
  id: string;
  productId: string;
  variantId: string;
  title: string;
  options: ChosenOption[];
  photoUrl: string | null;
  sku: string | null;
  unitPrice: number;
  mrp: number | null;
  quantity: number;
  total: number;
  /** Grocery: the aisle and whether it's perishable, so it can't be returned. */
  category?: string;
  perishable?: boolean;
  /** The shop doesn't take this item back. */
  noReturn?: boolean;
  /** Grocery: the store didn't have it and refunded it. */
  unavailable?: boolean;
}
export interface OrderRefund {
  /** full: the order was cancelled. return: returned items. line: grocery lines the store didn't have. */
  kind: "full" | "return" | "line";
  /** line refunds: the lines. */
  lineIds?: string[];
  amount: number;
  reason: string | null;
  status: "pending" | "done";
  at: string;
}
/** Photos of what arrived, on a return; `canAdd` while the customer may send another. */
export interface ReturnPhotosView {
  photos: { id: string; url: string }[];
  canAdd: boolean;
}

/** requested and approved hold the shop's money until refunded or rejected. */
export type ReturnStatus = "requested" | "approved" | "rejected" | "refunded";
export interface OrderReturn {
  reason: ReturnReason;
  note: string | null;
  lines: { lineId: string; quantity: number }[];
  status: ReturnStatus;
  tripPaidBy: "shop" | "customer";
  /** Taken off the refund when the customer pays the trip back. */
  tripFee: number;
  /** What the customer gets back. */
  amount: number;
  requestedAt: string;
  decision: { by: Actor; note: string | null; at: string } | null;
  receivedAt: string | null;
}
export type TripStatus = "offered" | "accepted" | "picked_up" | "delivered" | "cancelled";
export interface Rider {
  name: string;
  avatarUrl: string | null;
  phone: string;
  vehicle: { type: "bike" | "scooter"; number: string };
}
interface DeliveryCore {
  carrier: "team" | "partner";
  status: TripStatus;
  rider: Rider | null;
}
export interface OrderAddressView {
  name: string;
  phone: string;
  line: string;
  landmark?: string | null;
  city: string;
  pincode: string;
  point: Point | null;
}

export type DeliverySlot =
  | { kind: "slot"; slotId: string; date: string; start: string; end: string; startAt: string; endAt: string }
  | { kind: "asap" };

interface OrderFields {
  id: string;
  orderNo: number;
  status: StoreOrderStatus;
  business: { id: string; name: string };
  lines: OrderLine[];
  method: Method;
  /** Grocery deliveries: the delivery window picked, or as soon as possible. */
  slot?: DeliverySlot | null;
  /** Null for pickup. */
  address: OrderAddressView | null;
  /** Pickup: where to collect it. */
  pickupAt: { address: string; point: Point | null; phone: string | null } | null;
  price: { items: number; delivery: number; deliveryKm: number | null; platformFee: number; discount: number; total: number };
  coupon: AppliedCoupon | null;
  note: string | null;
  timeline: { status: StoreOrderStatus; at: string; by: Actor }[];
  payBy: string | null;
  paymentPending: boolean;
  paidAt: string | null;
  /** Paid: refunded if the shop hasn't accepted by then. */
  acceptBy: string | null;
  deliveredAt: string | null;
  /** Set when a courier company has it. */
  courier?: Order["courier"];
  returnRule: string;
  returnUntil: string | null;
  return: OrderReturn | null;
  refunds: OrderRefund[];
  refunded: number;
  cancellation: { by: Actor; reason: string; at: string } | null;
  invoices?: InvoiceRef[];
  createdAt: string;
}
export interface ReviewableProduct {
  productId: string;
  title: string;
  canReview: boolean;
  reviewUntil: string | null;
}
export interface StoreOrder extends OrderFields {
  /** Null while the shop delivers it itself. */
  delivery: (DeliveryCore & { dropCode: string | null }) | null;
  /** Unpaid, or paid and not packed yet: a full refund. */
  canCancel: boolean;
  /** Delivered, the shop takes returns and the window is open. */
  canReturn: boolean;
  /** Delivered, and why it can't be returned. */
  whyNoReturn?: string | null;
  reviewable: ReviewableProduct[];
  /** How the delivery itself went. */
  deliveryRating?: { stars: number; text: string | null } | null;
  rateDeliveryUntil?: string | null;
  canReview?: boolean;
  reviewUntil?: string | null;
}
export interface Placed {
  order: StoreOrder;
  checkoutUrl: string;
}
export type MyOrdersView = "current" | "past" | "all";

// The desk: the owner and their team.

/** waiting: until the return window and the hold are over. return: a return is open. */
export type Payout = "none" | "waiting" | "return" | "released";
export interface DeskOrder extends OrderFields {
  customer: { name: string; phone: string | null };
  /** Null while you deliver it yourself. */
  delivery: (DeliveryCore & { jobId: string; pay: number; offerUntil: string | null }) | null;
  /** Automatic delivery, while it is at work. */
  sending?: ShopOrder["sending"];
  commission: number;
  vendorShare: number;
  payout: Payout;
  releaseAt: string | null;
  /** The steps you can move it to now. */
  next: StoreOrderStatus[];
  /** Paid and not delivered; always a full refund. */
  canCancel: boolean;
  /** Grocery only: paid or accepted, so lines can be marked unavailable and refunded. */
  canMarkUnavailable?: boolean;
}
export type DeskOrdersView = "open" | "returns" | "done" | "all";
export type MoveTo = "accepted" | "packed" | "out_for_delivery" | "ready_for_pickup" | "delivered";
export interface DeskStore {
  id: string;
  name: string;
  owner: boolean;
  /** The owner has every one. */
  permissions: string[];
  /** Orders paid and not delivered. */
  open: number;
  /** Returns open. */
  returns: number;
}
export interface DeliveryOptions {
  orderStatus: string;
  canAssign: boolean;
  reason: string | null;
  /** A courier may take it, so ask for the parcel's weight and size when it is packed. */
  askParcel?: boolean;
  team: { placeId: string; name: string; avatarUrl: string | null; vehicle: { type: "bike" | "scooter"; number: string } | null; ready: boolean }[];
  partner: { available: boolean; reason: string | null; pay: number; distanceKm: number | null; online: number };
}
export type AssignChoice = { carrier: "team"; placeId: string } | { carrier: "partner" };

// The owner's setup: shop settings and products.

export interface StoreSetupInput {
  delivery?: boolean;
  /** Its own people deliver. Off: only Ruxstar partners, in Ruxstar's delivery areas. */
  ownDelivery?: boolean;
  pickup?: boolean;
  radiusKm?: number | null;
  deliveryFee?: DeliveryFee;
  minOrder?: number;
  returns?: boolean;
  notes?: string | null;
  /** The owner is warned when a size or pack has this many left or fewer. */
  lowStockAt?: number;
}
export interface StoreSetupView extends StoreSetup {
  ownDelivery: boolean;
  lowStockAt: number;
  /** Ruxstar's return days, when returns are on. */
  returnDays: number;
}
export interface VariantInput {
  values?: string[];
  price: number;
  mrp?: number | null;
  stock: number;
  sku?: string | null;
}
export interface ProductInput extends ProductAboutInput {
  title: string;
  description?: string | null;
  options?: ProductOption[];
  variants: VariantInput[];
  hsn?: string | null;
  gstRateBps?: number | null;
  status?: "live" | "hidden";
}
export type ProductPatch = Partial<ProductInput>;
export interface VendorProduct extends ProductDetail {
  hsn: string | null;
  gstRateBps: number | null;
  removal: { reason: string; at: string } | null;
  createdAt: string;
  updatedAt: string;
}
export interface VendorProductFilters {
  status?: ProductStatus;
  q?: string;
  lowStock?: number;
  /** By the shop's own low-stock number; low leaves out what is sold out. */
  stock?: "low" | "out";
}

// The console.

export interface ConsoleStore extends StoreCard {
  ownerId: string;
  status: string;
  suspended: boolean;
  products: number;
  orders: number;
  createdAt: string;
}
/** A grocery store's week of delivery windows and as soon as possible, as its owner set them. */
export interface ConsoleGrocery {
  /** `day` 0 is Sunday; an `end` before the `start` runs past midnight. */
  slots: { id: string; day: number; start: string; end: string; capacity: number }[];
  cutoffMinutes: number;
  asap: boolean;
  /** When as soon as possible orders are taken. */
  hours: { from: string; to: string };
}
export interface ConsoleStoreDetail {
  store: ConsoleStore;
  setup: StoreSetup | null;
  openOrders: number;
  openReturns: number;
  /** Null for local shops. */
  grocery: ConsoleGrocery | null;
}
export interface ConsoleProduct extends VendorProduct {
  vendorId: string;
}
export interface BannedCategory {
  key: string;
  name: string;
  words: string[];
  active: boolean;
  updatedAt: string;
}
export interface ConsoleOrder extends DeskOrder {
  customerId: string;
  vendorId: string;
  releasedAt: string | null;
}
export interface ConsoleOrderFilters {
  shop?: string;
  status?: StoreOrderStatus;
  returns?: "open" | "rejected";
  when?: "today" | "week" | "open";
}

type Ok<R> = R extends { responses: infer Rs } ? Rs[keyof Rs & (200 | 201)] : never;
type Data<R> = Ok<R> extends { content: { "application/json": { data: infer D } } } ? D : never;
type Body<R> = R extends { requestBody?: { content: { "application/json": infer B } } } ? B : never;
type Query<R> = R extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;
type Item<T> = T extends readonly (infer I)[] ? I : T;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;

/** Each line stops compiling when the backend changes that shape; `npm run api:types` then shows what moved. */
export type ContractChecks = [
  Assert<Same<StoreRulesView, Data<paths["/v1/shop/rules"]["get"]>>>,
  Assert<Same<StoreCard, Item<Data<paths["/v1/shop/"]["get"]>>>>,
  Assert<Same<StoreFilters, Omit<Query<paths["/v1/shop/"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<StoreDetail, Data<paths["/v1/shop/{id}"]["get"]>>>,
  Assert<Same<ProductCard, Item<Data<paths["/v1/shop/products"]["get"]>>>>,
  Assert<Same<ProductFilters, Omit<Query<paths["/v1/shop/products"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<ProductDetail, Data<paths["/v1/shop/products/{id}"]["get"]>>>,
  Assert<Same<QuoteInput, Body<paths["/v1/shop/{id}/quote"]["post"]>>>,
  Assert<Same<Quote, Data<paths["/v1/shop/{id}/quote"]["post"]>>>,
  Assert<Same<PlaceInput, Body<paths["/v1/shop/{id}/orders"]["post"]>>>,
  Assert<Same<Placed, Data<paths["/v1/shop/{id}/orders"]["post"]>>>,
  Assert<Same<StoreOrder, Item<Data<paths["/v1/shop/orders"]["get"]>>>>,
  Assert<Same<StoreOrder, Data<paths["/v1/shop/orders/{id}"]["get"]>>>,
  Assert<Same<StoreOrder, Data<paths["/v1/shop/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<StoreOrder, Data<paths["/v1/shop/orders/{id}/return"]["post"]>>>,
  Assert<Same<ReturnPhotosView, Data<paths["/v1/shop/orders/{id}/return/photos"]["get"]>>>,
  Assert<Same<ReturnInput, Body<paths["/v1/shop/orders/{id}/return"]["post"]>>>,
  Assert<Same<{ checkoutUrl: string }, Data<paths["/v1/shop/orders/{id}/pay"]["post"]>>>,
  Assert<Same<DeskStore, Item<Data<paths["/v1/shop/desk/stores"]["get"]>>>>,
  Assert<Same<DeskOrder, Item<Data<paths["/v1/shop/desk/stores/{id}/orders"]["get"]>>>>,
  Assert<Same<DeskOrder, Data<paths["/v1/shop/desk/orders/{id}"]["get"]>>>,
  Assert<Same<DeskOrder, Data<paths["/v1/shop/desk/orders/{id}/move"]["post"]>>>,
  Assert<Same<DeskOrder, Data<paths["/v1/shop/desk/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<DeskOrder, Data<paths["/v1/shop/desk/orders/{id}/return/decide"]["post"]>>>,
  Assert<Same<DeskOrder, Data<paths["/v1/shop/desk/orders/{id}/return/received"]["post"]>>>,
  Assert<Same<DeliveryOptions, Data<paths["/v1/shop/desk/orders/{id}/delivery"]["get"]>>>,
  Assert<Same<AssignChoice, Body<paths["/v1/shop/desk/orders/{id}/delivery"]["post"]>>>,
  Assert<Same<VendorProduct, Item<Data<paths["/v1/shop/desk/stores/{id}/products"]["get"]>>>>,
  Assert<Same<VendorProductFilters, Omit<Query<paths["/v1/shop/desk/stores/{id}/products"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<VendorProduct, Data<paths["/v1/shop/desk/products/{id}"]["patch"]>>>,
  Assert<Same<ProductPatch, Body<paths["/v1/shop/desk/products/{id}"]["patch"]>>>,
  Assert<Same<VendorProduct, Data<paths["/v1/shop/desk/products/{id}/stock"]["put"]>>>,
  Assert<Same<StoreSetupView, Data<paths["/v1/vendor/businesses/{id}/shop"]["get"]>>>,
  Assert<Same<StoreSetupInput, Body<paths["/v1/vendor/businesses/{id}/shop"]["put"]>>>,
  Assert<Same<VendorProduct, Item<Data<paths["/v1/vendor/businesses/{id}/products"]["get"]>>>>,
  Assert<Same<VendorProduct, Data<paths["/v1/vendor/businesses/{id}/products"]["post"]>>>,
  Assert<Same<ProductInput, Body<paths["/v1/vendor/businesses/{id}/products"]["post"]>>>,
  Assert<Same<VendorProduct, Data<paths["/v1/vendor/products/{id}"]["get"]>>>,
  Assert<Same<VendorProduct, Data<paths["/v1/vendor/products/{id}"]["patch"]>>>,
  Assert<Same<VendorProduct, Data<paths["/v1/vendor/products/{id}/photo"]["put"]>>>,
  Assert<Same<ConsoleStore, Item<Data<paths["/v1/ruxstar/shop/stores"]["get"]>>>>,
  Assert<Same<ConsoleStoreDetail, Data<paths["/v1/ruxstar/shop/stores/{id}"]["get"]>>>,
  Assert<Same<ConsoleProduct, Item<Data<paths["/v1/ruxstar/shop/products"]["get"]>>>>,
  Assert<Same<ConsoleProduct, Data<paths["/v1/ruxstar/shop/products/{id}"]["get"]>>>,
  Assert<Same<BannedCategory, Item<Data<paths["/v1/ruxstar/shop/banned"]["get"]>>>>,
  Assert<Same<BannedCategory, Data<paths["/v1/ruxstar/shop/banned"]["post"]>>>,
  Assert<Same<BannedCategory, Data<paths["/v1/ruxstar/shop/banned/{key}"]["patch"]>>>,
  Assert<Same<ConsoleOrder, Item<Data<paths["/v1/ruxstar/shop/orders"]["get"]>>>>,
  Assert<Same<ConsoleOrderFilters, Omit<Query<paths["/v1/ruxstar/shop/orders"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<ConsoleOrder, Data<paths["/v1/ruxstar/shop/orders/{id}"]["get"]>>>,
  Assert<Same<ConsoleOrder, Data<paths["/v1/ruxstar/shop/orders/{id}/return"]["post"]>>>,
  Assert<Same<StoreRules, NonNullable<Item<Data<paths["/v1/ruxstar/modules"]["get"]>>["shopRules"]>>>,
];
