import { signedIn } from "./account";
import { API_URL, ApiError, type ApiErrorBody } from "./client";
import type {
  GroceryCategory,
  GroceryProductInput,
  GroceryProductPatch,
  GroceryRulesView,
  GrocerySetupInput,
  GrocerySetupView,
  GroceryStoreDetail,
  SlotsView,
  UnavailableInput,
} from "./grocery-types";
import type { Parcel } from "./orders";
import type { paths } from "./schema";
import type { MyReview, Review } from "./reviews";
import type { Page } from "./social";
import type {
  AssignChoice,
  BannedCategory,
  ConsoleOrder,
  ConsoleOrderFilters,
  ConsoleProduct,
  ConsoleStore,
  ConsoleStoreDetail,
  DeliveryOptions,
  DeskOrder,
  DeskOrdersView,
  DeskStore,
  MoveTo,
  MyOrdersView,
  Placed,
  PlaceInput,
  ProductCard,
  ProductDetail,
  ProductFilters,
  ProductInput,
  ProductPatch,
  ProductStatus,
  Quote,
  QuoteInput,
  ReturnInput,
  ReturnPhotosView,
  StoreCard,
  StoreDetail,
  StoreFilters,
  StoreOrder,
  StoreRulesView,
  StoreSetupInput,
  StoreSetupView,
  VendorProduct,
  VendorProductFilters,
} from "./store-types";

export type * from "./store-types";
export type {
  GroceryCategory,
  GroceryHours,
  GroceryProductInput,
  GroceryProductPatch,
  GroceryRules,
  GroceryRulesView,
  GrocerySetupInput,
  GrocerySetupView,
  GroceryStoreDetail,
  OpenSlot,
  PackInput,
  SlotsView,
  UnavailableInput,
  WeeklySlot,
  WeeklySlotInput,
} from "./grocery-types";

/** Local shops and grocery stores run on one engine with the same routes under their own paths. */
export type StoreModule = "shop" | "grocery";

type Query = Record<string, string | number | boolean | undefined>;
interface Call {
  query?: Query;
  body?: unknown;
  /** The raw file, sent as its own content type. */
  file?: Blob;
  key?: string;
}

/** A small typed fetch with the same headers, cookies and errors as `api`, which also sends the raw product photo. */
async function call<T>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, { query, body, file, key }: Call = {}): Promise<T> {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query ?? {})) if (value !== undefined && value !== "") search.set(name, String(value));
  const headers: Record<string, string> = { "X-Client": "web" };
  if (key) headers["Idempotency-Key"] = key;
  if (file) headers["Content-Type"] = file.type;
  else if (body !== undefined) headers["Content-Type"] = "application/json";
  const qs = search.toString();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}${qs ? `?${qs}` : ""}`, {
      method,
      credentials: "include",
      headers,
      body: file ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError(0, "NETWORK", "You seem to be offline. Check your connection and try again.");
  }
  const parsed = (await response.json().catch(() => null)) as (T & { error?: ApiErrorBody }) | null;
  const requestId = response.headers.get("x-request-id");
  if (response.ok && parsed) return parsed;
  if (parsed?.error) throw new ApiError(response.status, parsed.error.code, parsed.error.message, parsed.error.details, requestId);
  throw new ApiError(response.status, "INTERNAL", "Something went wrong on our side.", [], requestId);
}

const one = async <T>(method: Parameters<typeof call>[0], path: string, options?: Call) =>
  (await signedIn(() => call<{ data: T }>(method, path, options))).data;
const list = async <T>(path: string, query?: Query): Promise<Page<T>> => {
  const envelope = await signedIn(() => call<{ data: T[]; meta: { nextCursor?: string | null } }>("GET", path, { query }));
  return { items: envelope.data, nextCursor: envelope.meta?.nextCursor ?? null };
};
const enc = encodeURIComponent;
const isId = (id: string) => /^[a-f0-9]{24}$/.test(id);

/** For the server: a public read cached for a minute like the page. Null when it isn't there; the page then loads it in the browser. */
async function fetchPublic<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, { headers: { "X-Client": "web" }, next: { revalidate: 60 } });
    if (!res.ok) return null;
    return ((await res.json()) as { data: T }).data;
  } catch {
    return null;
  }
}

/** For the server: the first page of a public list, cached for a minute like the page. */
async function fetchPublicPage<T>(path: string): Promise<Page<T> | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, { headers: { "X-Client": "web" }, next: { revalidate: 60 } });
    if (!res.ok) return null;
    const body = (await res.json()) as { data: T[]; meta: { nextCursor?: string | null } };
    return { items: body.data, nextCursor: body.meta?.nextCursor ?? null };
  } catch {
    return null;
  }
}

/** Where each module's routes are: customers', the owner's and the console's. */
const BASES: Record<StoreModule, { customer: string; vendor: string; console: string }> = {
  shop: { customer: "/v1/shop", vendor: "/v1/vendor", console: "/v1/ruxstar/shop" },
  grocery: { customer: "/v1/grocery", vendor: "/v1/vendor/grocery", console: "/v1/ruxstar/grocery" },
};

/** Everything the two modules share, against one module's routes. */
function storeApi(module: StoreModule) {
  const { customer: at, vendor, console: consoleAt } = BASES[module];
  const reviewPath = (orderId: string, productId: string) => `${at}/orders/${enc(orderId)}/products/${enc(productId)}/review`;

  return {
    // Finding stores and products. These work signed out too.

    listStores: (filters: StoreFilters, cursor?: string) => list<StoreCard>(`${at}/`, { ...filters, cursor }),

    getStore: (id: string) => one<StoreDetail>("GET", `${at}/${enc(id)}`),

    fetchPublicStore: (id: string) => (isId(id) ? fetchPublic<StoreDetail>(`${at}/${id}`) : Promise.resolve(null)),

    listProducts: (filters: ProductFilters, cursor?: string, limit?: number) => list<ProductCard>(`${at}/products`, { ...filters, cursor, limit }),

    /** For the server: a store's first products, cached for a minute like its page. */
    fetchPublicProducts: async (shopId: string, limit: number) =>
      isId(shopId) ? fetchPublicPage<ProductCard>(`${at}/products?shop=${shopId}&limit=${limit}`) : null,

    getProduct: (id: string) => one<ProductDetail>("GET", `${at}/products/${enc(id)}`),

    fetchPublicProduct: async (id: string): Promise<ProductDetail | null> => {
      if (!isId(id)) return null;
      const product = await fetchPublic<ProductDetail>(`${at}/products/${id}`);
      return product?.status === "live" ? product : null;
    },

    productReviews: (id: string, cursor?: string, limit?: number) => list<Review>(`${at}/products/${enc(id)}/reviews`, { cursor, limit }),

    /** For the server: a product's first reviews, cached for a minute like the page. */
    fetchProductReviews: async (id: string, limit: number) => (isId(id) ? fetchPublicPage<Review>(`${at}/products/${id}/reviews?limit=${limit}`) : null),

    // The cart and ordering.

    /** Prices the cart as it is now; nothing is held. A sold-out line is an error naming it. */
    quoteCart: (shopId: string, body: QuoteInput) => one<Quote>("POST", `${at}/${enc(shopId)}/quote`, { body }),

    /** Pass the same key when retrying the same click. */
    placeStoreOrder: (shopId: string, body: PlaceInput, key: string) => one<Placed>("POST", `${at}/${enc(shopId)}/orders`, { body, key }),

    // Your orders.

    myStoreOrders: (view: MyOrdersView, cursor?: string) => list<StoreOrder>(`${at}/orders`, { view, cursor }),

    getStoreOrder: (id: string) => one<StoreOrder>("GET", `${at}/orders/${enc(id)}`),

    payStoreOrder: (id: string, returnTo: string) => one<{ checkoutUrl: string }>("POST", `${at}/orders/${enc(id)}/pay`, { body: { returnTo } }),

    /** Before the store packs it: everything back. */
    cancelStoreOrder: (id: string, reason: string | undefined, key: string) =>
      one<StoreOrder>("POST", `${at}/orders/${enc(id)}/cancel`, { body: reason ? { reason } : {}, key }),

    /** How the delivery itself went, apart from product reviews. */
    rateStoreDelivery: (id: string, body: { stars: number; text: string | null }) => one<StoreOrder>("PUT", `${at}/orders/${enc(id)}/delivery-rating`, { body }),

    returnStoreOrder: (id: string, body: ReturnInput, key: string) => one<StoreOrder>("POST", `${at}/orders/${enc(id)}/return`, { body, key }),

    /** What arrived, on a return. The links open for 10 minutes. */
    returnPhotos: (id: string, viewer: "customer" | "desk" | "staff") =>
      one<ReturnPhotosView>("GET", `${viewer === "staff" ? consoleAt : viewer === "desk" ? `${at}/desk` : at}/orders/${enc(id)}/return/photos`),

    addReturnPhoto: (id: string, file: Blob, key: string) => one<ReturnPhotosView>("POST", `${at}/orders/${enc(id)}/return/photos`, { file, key }),

    /** Null until the customer reviews it. */
    myProductReview: (orderId: string, productId: string) => one<MyReview | null>("GET", reviewPath(orderId, productId)),

    writeProductReview: async (orderId: string, productId: string, body: { rating: number; text?: string | null }) =>
      (await one<MyReview>("PUT", reviewPath(orderId, productId), { body }))!,

    deleteProductReview: async (orderId: string, productId: string) => {
      await one<{ done: true }>("DELETE", reviewPath(orderId, productId));
    },

    reportStoreReview: async (reviewId: string, body: { reason: string; note?: string }) => {
      await one<{ done: true }>("POST", `${at}/reviews/${enc(reviewId)}/report`, { body });
    },

    // The owner's products.

    businessProducts: (businessId: string, filters: VendorProductFilters, cursor?: string) =>
      list<VendorProduct>(`${vendor}/businesses/${enc(businessId)}/products`, { ...filters, cursor }),

    vendorProduct: (id: string) => one<VendorProduct>("GET", `${vendor}/products/${enc(id)}`),

    deleteProduct: (id: string) => one<{ done: true }>("DELETE", `${vendor}/products/${enc(id)}`),

    /** JPEG, PNG or WebP up to 8 MB. One per product; a new one replaces it. */
    setProductPhoto: (id: string, file: Blob) => one<VendorProduct>("PUT", `${vendor}/products/${enc(id)}/photo`, { file }),

    removeProductPhoto: (id: string) => one<VendorProduct>("DELETE", `${vendor}/products/${enc(id)}/photo`),

    /** Adds one of up to 4 photos; the first is the main one. */
    addProductPhoto: (id: string, file: Blob) => one<VendorProduct>("POST", `${vendor}/products/${enc(id)}/photos`, { file }),

    makeMainPhoto: (id: string, photoId: string) => one<VendorProduct>("PUT", `${vendor}/products/${enc(id)}/photos/${enc(photoId)}/main`),

    removeOnePhoto: (id: string, photoId: string) => one<VendorProduct>("DELETE", `${vendor}/products/${enc(id)}/photos/${enc(photoId)}`),

    // The desk: the owner, and team members with the module's permissions.

    deskStores: async () => (await list<DeskStore>(`${at}/desk/stores`)).items,

    deskOrders: (shopId: string, view: DeskOrdersView, cursor?: string) => list<DeskOrder>(`${at}/desk/stores/${enc(shopId)}/orders`, { view, cursor }),

    deskOrder: (id: string) => one<DeskOrder>("GET", `${at}/desk/orders/${enc(id)}`),

    moveDeskOrder: (id: string, status: MoveTo, key: string, parcel?: Parcel) => one<DeskOrder>("POST", `${at}/desk/orders/${enc(id)}/move`, { body: { status, ...(parcel ? { parcel } : {}) }, key }),

    /** The customer gets everything back and the stock goes back. */
    cancelDeskOrder: (id: string, reason: string, key: string) => one<DeskOrder>("POST", `${at}/desk/orders/${enc(id)}/cancel`, { body: { reason }, key }),

    deskDeliveryOptions: (id: string) => one<DeliveryOptions>("GET", `${at}/desk/orders/${enc(id)}/delivery`),

    assignDeskDelivery: (id: string, choice: AssignChoice, key: string) => one<DeskOrder>("POST", `${at}/desk/orders/${enc(id)}/delivery`, { body: choice, key }),

    /** Before the rider picks it up; the order stays packed. */
    cancelDeskDelivery: (id: string) => one<DeskOrder>("DELETE", `${at}/desk/orders/${enc(id)}/delivery`),

    /** Turning it down needs a note the customer reads. */
    decideDeskReturn: (id: string, body: { decision: "approve" | "reject"; note?: string }, key: string) =>
      one<DeskOrder>("POST", `${at}/desk/orders/${enc(id)}/return/decide`, { body, key }),

    /** The items are back: the customer is refunded out of the store's share. */
    receivedDeskReturn: (id: string, note: string | undefined, key: string) =>
      one<DeskOrder>("POST", `${at}/desk/orders/${enc(id)}/return/received`, { body: note ? { note } : {}, key }),

    deskProducts: (shopId: string, filters: VendorProductFilters, cursor?: string) =>
      list<VendorProduct>(`${at}/desk/stores/${enc(shopId)}/products`, { ...filters, cursor }),

    /** Each variant sent is set to the number given. */
    setDeskStock: (id: string, variants: { variantId: string; stock: number }[]) =>
      one<VendorProduct>("PUT", `${at}/desk/products/${enc(id)}/stock`, { body: { variants } }),

    // The console.

    consoleStores: (filters: { city?: string; q?: string }, cursor?: string) => list<ConsoleStore>(`${consoleAt}/stores`, { ...filters, cursor }),

    consoleStore: (id: string) => one<ConsoleStoreDetail>("GET", `${consoleAt}/stores/${enc(id)}`),

    consoleProducts: (filters: { status?: ProductStatus; shop?: string; city?: string; q?: string }, cursor?: string) =>
      list<ConsoleProduct>(`${consoleAt}/products`, { ...filters, cursor }),

    consoleProduct: (id: string) => one<ConsoleProduct>("GET", `${consoleAt}/products/${enc(id)}`),

    /** It leaves the listings for good; the store is told the reason. */
    takeDownProduct: (id: string, reason: string, key: string) => one<ConsoleProduct>("POST", `${consoleAt}/products/${enc(id)}/take-down`, { body: { reason }, key }),

    consoleOrders: (filters: ConsoleOrderFilters, cursor?: string) => list<ConsoleOrder>(`${consoleAt}/orders`, { ...filters, cursor }),

    consoleOrder: (id: string) => one<ConsoleOrder>("GET", `${consoleAt}/orders/${enc(id)}`),

    consoleCancelOrder: (id: string, reason: string, key: string) => one<ConsoleOrder>("POST", `${consoleAt}/orders/${enc(id)}/cancel`, { body: { reason }, key }),

    /** refund: the items are back (or needn't be), pay the customer now. Both sides read the note. */
    consoleDecideReturn: (id: string, body: { decision: "approve" | "reject" | "refund"; note: string }, key: string) =>
      one<ConsoleOrder>("POST", `${consoleAt}/orders/${enc(id)}/return`, { body, key }),
  };
}

export type StoreApi = ReturnType<typeof storeApi>;

/** Each module's routes, for screens shared by local shops and grocery stores. */
export const STORE_API: Record<StoreModule, StoreApi> = { shop: storeApi("shop"), grocery: storeApi("grocery") };

export const {
  listStores,
  getStore,
  fetchPublicStore,
  listProducts,
  fetchPublicProducts,
  getProduct,
  fetchPublicProduct,
  productReviews,
  fetchProductReviews,
  quoteCart,
  placeStoreOrder,
  myStoreOrders,
  getStoreOrder,
  payStoreOrder,
  cancelStoreOrder,
  returnStoreOrder,
  myProductReview,
  writeProductReview,
  deleteProductReview,
  reportStoreReview,
  businessProducts,
  vendorProduct,
  deleteProduct,
  setProductPhoto,
  removeProductPhoto,
  deskStores,
  deskOrders,
  deskOrder,
  moveDeskOrder,
  cancelDeskOrder,
  deskDeliveryOptions,
  assignDeskDelivery,
  cancelDeskDelivery,
  decideDeskReturn,
  receivedDeskReturn,
  deskProducts,
  setDeskStock,
  consoleStores,
  consoleStore,
  consoleProducts,
  consoleProduct,
  takeDownProduct,
  consoleOrders,
  consoleOrder,
  consoleCancelOrder,
  consoleDecideReturn,
} = STORE_API.shop;

// Local shops only.

export const storeRules = () => one<StoreRulesView>("GET", "/v1/shop/rules");

export const storeSetup = (businessId: string) => one<StoreSetupView>("GET", `/v1/vendor/businesses/${enc(businessId)}/shop`);

export const saveStoreSetup = (businessId: string, body: StoreSetupInput) => one<StoreSetupView>("PUT", `/v1/vendor/businesses/${enc(businessId)}/shop`, { body });

export const createProduct = (businessId: string, body: ProductInput, key: string) =>
  one<VendorProduct>("POST", `/v1/vendor/businesses/${enc(businessId)}/products`, { body, key });

export const deskUpdateProduct = (id: string, body: ProductPatch) => one<VendorProduct>("PATCH", `/v1/shop/desk/products/${enc(id)}`, { body });

export const bannedCategories = async () => (await list<BannedCategory>("/v1/ruxstar/shop/banned")).items;

export const createBanned = (body: { key: string; name: string; words: string[] }, key: string) => one<BannedCategory>("POST", "/v1/ruxstar/shop/banned", { body, key });

export const updateBanned = (bannedKey: string, body: { name?: string; words?: string[]; active?: boolean }) =>
  one<BannedCategory>("PATCH", `/v1/ruxstar/shop/banned/${enc(bannedKey)}`, { body });

// Grocery stores only: delivery windows, aisles, packs, and lines the store didn't have.

export const groceryRules = () => one<GroceryRulesView>("GET", "/v1/grocery/rules");

export type ProductStarters = paths["/v1/grocery/starters"]["get"]["responses"]["200"]["content"]["application/json"]["data"];
/** Ready-made sweets, bakery items and groceries, and common ingredients, to fill in a new product. */
export const productStarters = () => one<ProductStarters>("GET", "/v1/grocery/starters");

export const groceryCategories = async () => (await list<GroceryCategory>("/v1/grocery/categories")).items;

export const getGroceryStore = (id: string) => one<GroceryStoreDetail>("GET", `/v1/grocery/${enc(id)}`);

export const fetchPublicGroceryStore = (id: string) => (isId(id) ? fetchPublic<GroceryStoreDetail>(`/v1/grocery/${id}`) : Promise.resolve(null));

/** As soon as possible, and the windows open in the next few days with what's left in each. */
export const grocerySlots = (storeId: string) => one<SlotsView>("GET", `/v1/grocery/${enc(storeId)}/slots`);

export const grocerySetup = (businessId: string) => one<GrocerySetupView>("GET", `/v1/vendor/grocery/businesses/${enc(businessId)}/grocery`);

export const saveGrocerySetup = (businessId: string, body: GrocerySetupInput) =>
  one<GrocerySetupView>("PUT", `/v1/vendor/grocery/businesses/${enc(businessId)}/grocery`, { body });

export const createGroceryProduct = (businessId: string, body: GroceryProductInput, key: string) =>
  one<VendorProduct>("POST", `/v1/vendor/grocery/businesses/${enc(businessId)}/products`, { body, key });

/** The owner's edit. Sending packs replaces them, stock included. */
export const updateGroceryProduct = (id: string, body: GroceryProductPatch) => one<VendorProduct>("PATCH", `/v1/vendor/grocery/products/${enc(id)}`, { body });

/** The team's edit, with "Edit products". */
export const deskUpdateGroceryProduct = (id: string, body: GroceryProductPatch) => one<VendorProduct>("PATCH", `/v1/grocery/desk/products/${enc(id)}`, { body });

/** Before it's packed: the lines are refunded and sold out. Marking every line cancels the order. */
export const markUnavailable = (id: string, body: UnavailableInput, key: string) =>
  one<DeskOrder>("POST", `/v1/grocery/desk/orders/${enc(id)}/unavailable`, { body, key });
