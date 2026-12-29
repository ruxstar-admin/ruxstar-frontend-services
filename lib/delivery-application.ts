import type { DeliveryCase } from "./api/kyc";

export type ApplicationStep = { label: string; state: "done" | "now" | "todo"; note: string };

/** Where a delivery partner application is, step by step, the same on the website and the app. */
export function applicationSteps(c: DeliveryCase): ApplicationStep[] {
  const licence = !!c.licence.number && c.licence.photo;
  const vehicle = !!c.vehicle.type && !!c.vehicle.number && c.vehicle.photo;
  const sent = c.status === "submitted" || c.status === "approved";
  const review =
    c.status === "approved" ? "Approved" : c.status === "submitted" ? "Being checked, usually within a day" : c.status === "rejected" ? "Needs a change" : c.status === "locked" ? "On hold" : "Not sent yet";
  const steps = [
    { label: "Identity verified", done: c.identityVerified, note: c.identityVerified ? "Done" : "Aadhaar, PAN and a selfie" },
    { label: "Driving licence", done: licence, note: licence ? "Added" : "Number and a photo" },
    { label: "Bike or scooter", done: vehicle, note: vehicle ? "Added" : "Number plate and a photo" },
    { label: "Checked by Ruxstar", done: c.status === "approved", note: review },
  ];
  const current = sent ? 3 : steps.findIndex((s) => !s.done);
  return steps.map(({ label, done, note }, i) => ({ label, note, state: done ? "done" : i === current ? "now" : "todo" }));
}

export const isPincode = (value: string) => /^[1-9]\d{5}$/.test(value.trim());

export const AREA_TITLE = "Do we deliver near you?";
export const areaYes = (city: string) => `Yes, Ruxstar partners deliver in ${city}. You get offers there once you’re approved.`;
export const areaNo = (city: string) => `Ruxstar partners don’t deliver in ${city} yet. You can still apply, to deliver for a shop you work for.`;
export const areaWaiting = (city: string) => `We’ll tell you when deliveries start in ${city}.`;
