/**
 * Grocery stores' API shapes (the `grocery` module), written from the backend's `src/modules/grocery/contracts.ts`.
 * Grocery runs on the local shops' engine: everything shared is in `store-types.ts`, with the grocery-only fields
 * optional there. The checks below hold those shared shapes to the grocery routes too.
 */

import type { paths } from "./schema";
import type {
  AssignChoice,
  ConsoleOrder,
  ConsoleOrderFilters,
  ConsoleProduct,
  ConsoleStore,
  ConsoleStoreDetail,
  DeliveryOptions,
  DeskOrder,
  DeskStore,
  GroceryStoreInfo,
  PackUnit,
  Placed,
  PlaceInput,
  ProductAboutInput,
  ProductCard,
  ProductDetail,
  ProductFilters,
  Quote,
  QuoteInput,
  ReturnInput,
  StoreCard,
  StoreDetail,
  StoreFilters,
  StoreOrder,
  StoreSetupInput,
  StoreSetupView,
  VendorProduct,
  VendorProductFilters,
} from "./store-types";

export interface GroceryRules {
  returnDays: number;
  releaseHours: number;
  holdMinutes: number;
  acceptHours: number;
  maxProducts: number;
  /** Packs a product has at most. */
  maxPacks: number;
  maxLines: number;
  maxQuantity: number;
  /** Days ahead a customer can pick a delivery window. */
  slotDays: number;
  /** Windows a store has a week at most. */
  maxSlots: number;
}
export interface GroceryRulesView extends GroceryRules {
  commissionBps: number;
  platformFee: number;
}

/** An aisle: fruits_vegetables "Fruits & vegetables", dairy_eggs, bakery and so on. */
export interface GroceryCategory {
  key: string;
  label: string;
}

export type GroceryStoreDetail = StoreDetail & { grocery: GroceryStoreInfo };

export interface OpenSlot {
  slotId: string;
  /** The store's day, `YYYY-MM-DD`. */
  date: string;
  start: string;
  end: string;
  startAt: string;
  endAt: string;
  /** Taking orders until then. */
  closesAt: string;
  /** Orders it still takes. */
  left: number;
}
export interface SlotsView {
  asap: { offered: boolean; now: boolean; whyNot: string | null };
  slots: OpenSlot[];
}

/** One delivery window each week. `day` is 0 for Sunday; an end before the start runs past midnight. */
export interface WeeklySlotInput {
  /** Kept from the setup so customers' picks stay; a new one has none. */
  id?: string;
  day: number;
  start: string;
  end: string;
  capacity: number;
}
export interface WeeklySlot extends WeeklySlotInput {
  id: string;
}
export interface GroceryHours {
  from: string;
  to: string;
}
export interface GrocerySetupView extends StoreSetupView {
  slots: WeeklySlot[];
  cutoffMinutes: number;
  asap: boolean;
  hours: GroceryHours;
}
/** Sending `slots` replaces the whole week. */
export interface GrocerySetupInput extends StoreSetupInput {
  slots?: WeeklySlotInput[];
  cutoffMinutes?: number;
  asap?: boolean;
  hours?: GroceryHours;
}

export interface PackInput {
  quantity: number;
  unit: PackUnit;
  price: number;
  mrp?: number | null;
  stock: number;
  sku?: string | null;
}
export interface GroceryProductInput extends ProductAboutInput {
  title: string;
  description?: string | null;
  category: string;
  perishable: boolean;
  /** One variant each. */
  packs: PackInput[];
  hsn?: string | null;
  gstRateBps?: number | null;
  status?: "live" | "hidden";
}
/** Sending `packs` replaces them, stock included. */
export type GroceryProductPatch = Partial<GroceryProductInput>;

export interface UnavailableInput {
  lineIds: string[];
  note?: string;
}

type Ok<R> = R extends { responses: infer Rs } ? Rs[keyof Rs & (200 | 201)] : never;
type Data<R> = Ok<R> extends { content: { "application/json": { data: infer D } } } ? D : never;
type Body<R> = R extends { requestBody?: { content: { "application/json": infer B } } } ? B : never;
type Query<R> = R extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;
type Item<T> = T extends readonly (infer I)[] ? I : T;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;
type Stock = { variants: { variantId: string; stock: number }[] };

/** Each line stops compiling when the backend changes that shape; `npm run api:types` then shows what moved. */
export type ContractChecks = [
  Assert<Same<GroceryRulesView, Data<paths["/v1/grocery/rules"]["get"]>>>,
  Assert<Same<GroceryCategory, Item<Data<paths["/v1/grocery/categories"]["get"]>>>>,
  Assert<Same<SlotsView, Data<paths["/v1/grocery/{id}/slots"]["get"]>>>,
  Assert<Same<StoreCard, Item<Data<paths["/v1/grocery/"]["get"]>>>>,
  Assert<Same<StoreFilters, Omit<Query<paths["/v1/grocery/"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<GroceryStoreDetail, Data<paths["/v1/grocery/{id}"]["get"]>>>,
  Assert<Same<ProductCard, Item<Data<paths["/v1/grocery/products"]["get"]>>>>,
  Assert<Same<ProductFilters, Omit<Query<paths["/v1/grocery/products"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<ProductDetail, Data<paths["/v1/grocery/products/{id}"]["get"]>>>,
  Assert<Same<QuoteInput, Body<paths["/v1/grocery/{id}/quote"]["post"]>>>,
  Assert<Same<Quote, Data<paths["/v1/grocery/{id}/quote"]["post"]>>>,
  Assert<Same<PlaceInput, Body<paths["/v1/grocery/{id}/orders"]["post"]>>>,
  Assert<Same<Placed, Data<paths["/v1/grocery/{id}/orders"]["post"]>>>,
  Assert<Same<StoreOrder, Item<Data<paths["/v1/grocery/orders"]["get"]>>>>,
  Assert<Same<StoreOrder, Data<paths["/v1/grocery/orders/{id}"]["get"]>>>,
  Assert<Same<StoreOrder, Data<paths["/v1/grocery/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<StoreOrder, Data<paths["/v1/grocery/orders/{id}/return"]["post"]>>>,
  Assert<Same<ReturnInput, Body<paths["/v1/grocery/orders/{id}/return"]["post"]>>>,
  Assert<Same<{ checkoutUrl: string }, Data<paths["/v1/grocery/orders/{id}/pay"]["post"]>>>,
  Assert<Same<DeskStore, Item<Data<paths["/v1/grocery/desk/stores"]["get"]>>>>,
  Assert<Same<DeskOrder, Item<Data<paths["/v1/grocery/desk/stores/{id}/orders"]["get"]>>>>,
  Assert<Same<DeskOrder, Data<paths["/v1/grocery/desk/orders/{id}"]["get"]>>>,
  Assert<Same<DeskOrder, Data<paths["/v1/grocery/desk/orders/{id}/move"]["post"]>>>,
  Assert<Same<DeskOrder, Data<paths["/v1/grocery/desk/orders/{id}/cancel"]["post"]>>>,
  Assert<Same<DeskOrder, Data<paths["/v1/grocery/desk/orders/{id}/unavailable"]["post"]>>>,
  Assert<Same<UnavailableInput, Body<paths["/v1/grocery/desk/orders/{id}/unavailable"]["post"]>>>,
  Assert<Same<DeskOrder, Data<paths["/v1/grocery/desk/orders/{id}/return/decide"]["post"]>>>,
  Assert<Same<DeskOrder, Data<paths["/v1/grocery/desk/orders/{id}/return/received"]["post"]>>>,
  Assert<Same<DeliveryOptions, Data<paths["/v1/grocery/desk/orders/{id}/delivery"]["get"]>>>,
  Assert<Same<AssignChoice, Body<paths["/v1/grocery/desk/orders/{id}/delivery"]["post"]>>>,
  Assert<Same<VendorProduct, Item<Data<paths["/v1/grocery/desk/stores/{id}/products"]["get"]>>>>,
  Assert<Same<VendorProductFilters, Omit<Query<paths["/v1/grocery/desk/stores/{id}/products"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<VendorProduct, Data<paths["/v1/grocery/desk/products/{id}"]["patch"]>>>,
  Assert<Same<GroceryProductPatch, Body<paths["/v1/grocery/desk/products/{id}"]["patch"]>>>,
  Assert<Same<VendorProduct, Data<paths["/v1/grocery/desk/products/{id}/stock"]["put"]>>>,
  Assert<Same<Stock, Body<paths["/v1/grocery/desk/products/{id}/stock"]["put"]>>>,
  Assert<Same<GrocerySetupView, Data<paths["/v1/vendor/grocery/businesses/{id}/grocery"]["get"]>>>,
  Assert<Same<GrocerySetupView, Data<paths["/v1/vendor/grocery/businesses/{id}/grocery"]["put"]>>>,
  Assert<Same<GrocerySetupInput, Body<paths["/v1/vendor/grocery/businesses/{id}/grocery"]["put"]>>>,
  Assert<Same<VendorProduct, Item<Data<paths["/v1/vendor/grocery/businesses/{id}/products"]["get"]>>>>,
  Assert<Same<VendorProduct, Data<paths["/v1/vendor/grocery/businesses/{id}/products"]["post"]>>>,
  Assert<Same<GroceryProductInput, Body<paths["/v1/vendor/grocery/businesses/{id}/products"]["post"]>>>,
  Assert<Same<VendorProduct, Data<paths["/v1/vendor/grocery/products/{id}"]["get"]>>>,
  Assert<Same<VendorProduct, Data<paths["/v1/vendor/grocery/products/{id}"]["patch"]>>>,
  Assert<Same<GroceryProductPatch, Body<paths["/v1/vendor/grocery/products/{id}"]["patch"]>>>,
  Assert<Same<VendorProduct, Data<paths["/v1/vendor/grocery/products/{id}/photo"]["put"]>>>,
  Assert<Same<ConsoleStore, Item<Data<paths["/v1/ruxstar/grocery/stores"]["get"]>>>>,
  Assert<Same<ConsoleStoreDetail, Data<paths["/v1/ruxstar/grocery/stores/{id}"]["get"]>>>,
  Assert<Same<ConsoleProduct, Item<Data<paths["/v1/ruxstar/grocery/products"]["get"]>>>>,
  Assert<Same<ConsoleProduct, Data<paths["/v1/ruxstar/grocery/products/{id}"]["get"]>>>,
  Assert<Same<ConsoleOrder, Item<Data<paths["/v1/ruxstar/grocery/orders"]["get"]>>>>,
  Assert<Same<ConsoleOrderFilters, Omit<Query<paths["/v1/ruxstar/grocery/orders"]["get"]>, "cursor" | "limit">>>,
  Assert<Same<ConsoleOrder, Data<paths["/v1/ruxstar/grocery/orders/{id}"]["get"]>>>,
  Assert<Same<ConsoleOrder, Data<paths["/v1/ruxstar/grocery/orders/{id}/return"]["post"]>>>,
  Assert<Same<GroceryRules, NonNullable<Item<Data<paths["/v1/ruxstar/modules"]["get"]>>["groceryRules"]>>>,
];
