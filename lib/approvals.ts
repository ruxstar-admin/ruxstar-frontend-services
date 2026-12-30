import type { Access } from "./api/admin";

// How a change waiting for approval reads. The app has the same words.

const FIELD: Record<string, string> = {
  title: "Title",
  permissions: "Permissions",
  managerId: "Reports to",
  leads: "Department head",
  onlyModules: "Modules",
  onlyCities: "Cities",
  commissionBps: "Commission",
  platformFee: "Platform fee",
  payoutFee: "Withdrawal fee",
  minPayout: "Smallest withdrawal",
  deliveryEnabled: "Delivery",
  live: "Live",
  signupsOpen: "New sign-ups",
  riderRate: "Partner pay",
  shopFeeMax: "Most a shop can charge",
  offerMinutes: "Offer waits",
  areas: "Where Ruxstar delivers",
  couriers: "Send parcels by courier",
  pausedCouriers: "Paused couriers",
  released: "Shop's share",
};
const rupees = (paise: unknown) => `₹${(Number(paise) / 100).toLocaleString("en-IN")}`;

export const fieldLabel = (field: string) => FIELD[field] ?? field;

export function fieldValue(field: string, value: unknown, names: { modules: Record<string, string>; catalog: Access["catalog"] }): string {
  if (field === "released") return value ? "Released now" : "On hold";
  if (field === "managerId") return value ? String(value) : "Ruxstar admins";
  if (field === "onlyModules") return (value as string[] | null)?.length ? (value as string[]).map((m) => names.modules[m] ?? m).join(", ") : "Every module";
  if (field === "onlyCities") return (value as string[] | null)?.length ? (value as string[]).map((c) => c.replace(/\b\w/g, (l) => l.toUpperCase())).join(", ") : "All of India";
  if (value === null || value === undefined) return "None";
  if (typeof value === "boolean") return value ? "On" : "Off";
  if (field === "permissions") return (value as string[]).map((key) => names.catalog.find((p) => p.key === key)?.label ?? key).join(", ") || "None";
  if (field === "commissionBps") return `${Number(value) / 100}%`;
  if (field === "platformFee" || field === "payoutFee" || field === "minPayout") return rupees(value);
  if (field === "offerMinutes") return `${String(value)} min`;
  if (field === "riderRate") {
    const r = value as { base: number; includedKm: number; perKm: number };
    return `${rupees(r.base)} for ${r.includedKm} km, then ${rupees(r.perKm)} a km`;
  }
  if (field === "shopFeeMax") {
    const r = value as { base: number; perKm: number };
    return `${rupees(r.base)} plus ${rupees(r.perKm)} a km`;
  }
  if (field === "pausedCouriers") return (value as { courier: string; area: string | null }[]).map((p) => (p.area ? `${p.courier} in ${p.area}` : p.courier)).join(", ") || "None";
  return Array.isArray(value) ? value.join(", ") || "None" : String(value);
}

/** The API names a module by its key; people read its label. */
export const approvalLabel = (a: { kind: string; label: string; module: string }, modules: Record<string, string>) => (a.kind === "module" ? `${modules[a.module] ?? a.module} settings` : a.label);
