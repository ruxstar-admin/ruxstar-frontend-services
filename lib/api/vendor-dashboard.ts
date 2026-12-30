import { signedIn } from "./account";
import { api, unwrap } from "./client";
import type { paths } from "./schema";

type Data<P extends keyof paths> = paths[P] extends { get: { responses: { 200: { content: { "application/json": { data: infer D } } } } } } ? D : never;

export type OrderCounts = Data<"/v1/vendor/orders/counts">;
export type TodoItem = Data<"/v1/vendor/todo">["items"][number];
export type UpcomingItem = Data<"/v1/vendor/upcoming">[number];
export type VendorAlert = Data<"/v1/vendor/alerts">[number];

const query = (business: string | undefined) => ({ params: { query: { business } } });

export const orderCounts = async (business?: string) => (await signedIn(() => unwrap(api.GET("/v1/vendor/orders/counts", query(business))))).data;
export const vendorTodo = async (business?: string) => (await signedIn(() => unwrap(api.GET("/v1/vendor/todo", query(business))))).data;
export const vendorHighlights = async (business?: string) => (await signedIn(() => unwrap(api.GET("/v1/vendor/highlights", query(business))))).data;
export const vendorUpcoming = async (business?: string) => (await signedIn(() => unwrap(api.GET("/v1/vendor/upcoming", query(business))))).data;
export const stockAlerts = async (business?: string) => (await signedIn(() => unwrap(api.GET("/v1/vendor/stock-alerts", query(business))))).data;
export const vendorAlerts = async () => (await signedIn(() => unwrap(api.GET("/v1/vendor/alerts")))).data;

export type ReviewSummary = Data<"/v1/vendor/reviews/summary">;
export type Customers = Data<"/v1/vendor/customers">;
export type Visits = Data<"/v1/vendor/visits">;
export type Found = Data<"/v1/vendor/search">[number];
export const reviewSummary = async (business?: string) => (await signedIn(() => unwrap(api.GET("/v1/vendor/reviews/summary", query(business))))).data;
export const vendorCustomers = async (days: { from?: string; to?: string }, business?: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/vendor/customers", { params: { query: { business, ...days } } })))).data;
export const vendorVisits = async (days: { from?: string; to?: string }, business?: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/vendor/visits", { params: { query: { business, ...days } } })))).data;
export type Demand = Data<"/v1/vendor/demand">;
/** When people look and what they buy near the vendor's businesses, added up. */
export const vendorDemand = async (business?: string) => (await signedIn(() => unwrap(api.GET("/v1/vendor/demand", query(business))))).data;
export const vendorSearch = async (q: string, business?: string) => (await signedIn(() => unwrap(api.GET("/v1/vendor/search", { params: { query: { q, business } } })))).data;

export type Earnings = Data<"/v1/vendor/earnings">;
export const vendorEarnings = async (days: { from?: string; to?: string }, business?: string) =>
  (await signedIn(() => unwrap(api.GET("/v1/vendor/earnings", { params: { query: { business, ...days } } })))).data;
