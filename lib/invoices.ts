import type { TagTone } from "@/components/ui";
import type { GstModule, Invoice, InvoiceKind, InvoiceRef } from "@/lib/api/invoices";
import { MODULE_LABEL } from "@/lib/api/shops";
import { vendorOrderHref } from "@/lib/vendor-links";

/** `freelance` is a business owner's documents opened under Freelancing, for freelancers without the vendor portal; the API sees `vendor`. */
export type InvoiceAudience = "customer" | "vendor" | "freelance" | "staff";

type InvoiceModule = GstModule;
type BusinessModule = keyof typeof MODULE_LABEL;

/** The kind of sale on a business's documents. Local shops are "ecommerce" in GST. */
export const saleKind = (module: BusinessModule): InvoiceModule => (module === "shop" ? "ecommerce" : module);
export const businessModule = (kind: InvoiceModule): BusinessModule => (kind === "ecommerce" ? "shop" : kind);
export const saleKindLabel = (kind: InvoiceModule) => MODULE_LABEL[businessModule(kind)];

/** Where the business opens the order a document is for. Null for a booking whose event or course isn't known. Same as the app. */
export function soldOrderHref(invoice: Pick<Invoice, "module" | "order">): string | null {
  const { id, listingId } = invoice.order;
  if ((invoice.module === "events" || invoice.module === "coaching") && !listingId) return null;
  return vendorOrderHref(businessModule(invoice.module), id, listingId);
}

/** What the CSV will have in it: "Nov 2026 · Tax invoices · Local shops". Same as the app. */
export const exportScope = (parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");

/** The business owner reading their own sales documents. */
export const isSeller = (audience: InvoiceAudience) => audience === "vendor" || audience === "freelance";

export const INVOICE_KIND: Record<InvoiceKind, string> = {
  tax_invoice: "Tax invoice",
  bill_of_supply: "Bill of supply",
  credit_note: "Credit note",
};

export const KIND_TONE: Record<InvoiceKind, TagTone> = { tax_invoice: "success", bill_of_supply: "neutral", credit_note: "warning" };

/** Where each audience opens a document. */
export const INVOICE_HOME: Record<InvoiceAudience, string> = {
  customer: "/invoices",
  vendor: "/vendor/invoices",
  freelance: "/freelance/invoices",
  staff: "/admin/invoices",
};

export const invoiceHref = (audience: InvoiceAudience, id: string) => `${INVOICE_HOME[audience]}/${id}`;

/** "Tax invoice", or "Tax invoice · Ruxstar platform fee" for the platform fee's own document. */
export const refTitle = (ref: Pick<InvoiceRef, "kind" | "role">) => (ref.role === "fee" ? `${INVOICE_KIND[ref.kind]} · Ruxstar platform fee` : INVOICE_KIND[ref.kind]);

const dayYear = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** "15 Nov 2026", in India time like the documents. */
export const issuedOn = (iso: string) => dayYear.format(new Date(iso));

/** 1800 → "18%", 50 → "0.5%". */
export const percent = (bps: number) => `${Number((bps / 100).toFixed(2))}%`;
