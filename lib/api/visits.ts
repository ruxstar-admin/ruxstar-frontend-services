import { api } from "./client";

const KEY = "ruxstar_visitor";
let device: string | null = null;

/** A random code for this browser, so two openings by one person count as one visitor. It says nothing about them. */
function visitor(): string {
  if (device) return device;
  try {
    device = localStorage.getItem(KEY);
  } catch {
    // Private windows can refuse storage; the code then lasts for this page.
  }
  if (!device || !/^[0-9a-f]{32}$/.test(device)) {
    device = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("");
    try {
      localStorage.setItem(KEY, device);
    } catch {
      // As above.
    }
  }
  return device;
}

/** Counts one opening of a business's public page. Never fails: a missed count must not disturb the page. */
export async function countVisit(businessId: string): Promise<void> {
  try {
    await api.POST("/v1/vendor/businesses/{id}/visit", { params: { path: { id: businessId } }, body: { device: visitor() } });
  } catch {
    // Not counted.
  }
}
