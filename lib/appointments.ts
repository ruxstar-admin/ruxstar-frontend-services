import type { Metadata } from "next";
import type { IconName, TagTone } from "@/components/ui";
import type { Amenity, ApptModule, ApptStatus, Audience, Gender, PlaceDetail, PlaceStatus, ServiceView, StaffView } from "@/lib/api/appointments";
import { money } from "@/lib/api/shops";
import type { TeamPermission } from "@/lib/api/team";
import { clockText } from "@/lib/turf";

export { addDays, clockOf, clockText, DAY_LONG, dayLong, dayShort, directionsUrl, hoursText, rangeText, stripDays, weekdayOf, whenText, WEEK } from "@/lib/turf";
export { istParts, istToday, paiseOf, timeText } from "@/lib/events";

export const APPT_MODULES: readonly ApptModule[] = ["salon", "clinic"];
export const isApptModule = (value: unknown): value is ApptModule => value === "salon" || value === "clinic";

interface Words {
  /** "salon", "clinic". */
  place: string;
  places: string;
  /** "stylist", "doctor". */
  staff: string;
  staffs: string;
  /** "service", "consultation". */
  service: string;
  services: string;
  /** Who comes in: "customer", "patient". */
  customer: string;
  label: string;
  icon: IconName;
  /** Where its places are on the site: "/salons". */
  path: string;
}

/** The words each module uses for the same things, the same as the API's. */
export const WORDS: Record<ApptModule, Words> = {
  salon: {
    place: "salon",
    places: "salons",
    staff: "stylist",
    staffs: "stylists",
    service: "service",
    services: "services",
    customer: "customer",
    label: "Salons & spas",
    icon: "scissors",
    path: "/salons",
  },
  clinic: {
    place: "clinic",
    places: "clinics",
    staff: "doctor",
    staffs: "doctors",
    service: "consultation",
    services: "consultations",
    customer: "patient",
    label: "Clinics",
    icon: "stethoscope",
    path: "/clinics",
  },
};

/** The three buttons on Discover: hospitals are clinics by module, picked out by their type of business. */
export type PlaceKind = ApptModule | "hospital";
export const PLACE_KINDS: Record<PlaceKind, { module: ApptModule; label: string; places: string; icon: IconName; noneYet: string }> = {
  salon: {
    module: "salon",
    label: "Salons & spas",
    places: "salons",
    icon: "scissors",
    noneYet: "Salons, spas and barbers on Ruxstar show up here as soon as they open for bookings.",
  },
  clinic: {
    module: "clinic",
    label: "Clinics",
    places: "clinics",
    icon: "stethoscope",
    noneYet: "Clinics on Ruxstar show up here as soon as they open for appointments.",
  },
  hospital: {
    module: "clinic",
    label: "Hospitals",
    places: "hospitals",
    icon: "hospital",
    noneYet: "Hospitals on Ruxstar show up here as soon as they open for appointments.",
  },
};

/** "Salon", "Doctor". */
export const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export const AMENITY_LABEL: Record<Amenity, string> = {
  parking: "Parking",
  wheelchair: "Wheelchair access",
  air_conditioning: "Air conditioned",
  wifi: "Wi-Fi",
  waiting_area: "Waiting area",
  washrooms: "Washrooms",
  drinking_water: "Drinking water",
  cards_upi: "Cards and UPI",
  pharmacy: "Pharmacy",
  lab: "Lab tests",
  home_visits: "Home visits",
  emergency: "Emergency care",
};
/** The amenities each module offers to pick from. */
export const AMENITIES: Record<ApptModule, readonly Amenity[]> = {
  salon: ["parking", "wheelchair", "air_conditioning", "wifi", "waiting_area", "washrooms", "drinking_water", "cards_upi", "home_visits"],
  clinic: ["parking", "wheelchair", "air_conditioning", "wifi", "waiting_area", "washrooms", "drinking_water", "cards_upi", "pharmacy", "lab", "home_visits", "emergency"],
};

export const AUDIENCE_LABEL: Record<Audience, string> = { women: "Women", men: "Men", unisex: "Unisex" };
export const AUDIENCES = Object.keys(AUDIENCE_LABEL) as Audience[];
export const GENDER_LABEL: Record<Gender, string> = { female: "Female", male: "Male", other: "Other" };
export const GENDERS = Object.keys(GENDER_LABEL) as Gender[];

export const APPT_STATUS: Record<ApptStatus, { label: string; tone: TagTone }> = {
  awaiting_payment: { label: "Not paid yet", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};
export const PLACE_STATUS: Record<PlaceStatus, { label: string; tone: TagTone }> = {
  draft: { label: "Draft", tone: "warning" },
  live: { label: "Live", tone: "success" },
  removed: { label: "Taken down", tone: "danger" },
};

type ActionOf<P> = P extends `${ApptModule}.${infer A}` ? A : never;
/** What a team permission at a place allows: `salon.block` is "block" at a salon. */
export type ApptAction = ActionOf<TeamPermission>;

/** "30 min", "1 hr", "1 hr 45 min". */
export function minutesText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/** Every quarter hour of the day for open and close pickers; `24:00` closes at midnight. */
export const QUARTER_HOURS = Array.from({ length: 97 }, (_, i) => {
  const value = `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`;
  return { value, label: i === 96 ? "Midnight" : clockText(value) };
});

/** "From ₹300", or why it can't be booked. */
export const priceFromText = (priceFrom: number | null) => (priceFrom === null ? "Not taking bookings" : `From ${money(priceFrom)}`);

/** "Hair · Nails · Makeup", at most three. */
export const categoriesText = (categories: readonly { name: string }[]) =>
  categories
    .slice(0, 3)
    .map((c) => c.name)
    .join(" · ") + (categories.length > 3 ? ` +${categories.length - 3}` : "");

/** Who can do every one of `services`: the ones each lists, or everyone when a service lists none. */
export function staffFor(services: readonly Pick<ServiceView, "staffIds">[], staff: readonly StaffView[]): StaffView[] {
  return staff.filter((s) => s.status === "live" && services.every((service) => !service.staffIds.length || service.staffIds.includes(s.id)));
}

/** The weekdays nobody who can do `services` works, for the date strip. */
export const closedWeekdaysFor = (staff: readonly Pick<StaffView, "hours">[]) => [0, 1, 2, 3, 4, 5, 6].filter((d) => !staff.some((s) => s.hours.some((h) => h.day === d)));

/** "Ravi, 34, male" for a clinic's patient. */
export const patientText = (p: { name: string; age: number; gender: Gender }) => `${p.name}, ${p.age}, ${GENDER_LABEL[p.gender].toLowerCase()}`;

// Where things are on the site.

export const placeHref = (module: ApptModule, id: string) => `${WORDS[module].path}/${id}`;

const isId = (id: string) => /^[a-f0-9]{24}$/.test(id);

/** A booking link's picks, keeping only well-formed ids and dates. */
export const bookQuery = (query: { services?: string; staff?: string; date?: string }) => ({
  services: (query.services ?? "").split(",").filter(isId),
  staff: query.staff && isId(query.staff) ? query.staff : undefined,
  date: query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? query.date : undefined,
});

/** A place page's title, description and share card; a place that isn't live isn't indexed. */
export function placeMetadata(module: ApptModule, place: PlaceDetail | null): Metadata {
  const words = WORDS[module];
  if (!place) return { title: `${capital(words.place)} · Ruxstar`, robots: { index: false } };
  const title = `${place.name} · Ruxstar`;
  const what = categoriesText(place.categories);
  const description = `${what ? `${what} in ` : ""}${place.city}. ${priceFromText(place.priceFrom)}. Book an appointment with ${place.business.name}.`;
  const photo = place.photos[0] ?? place.photo;
  const images = photo ? [{ url: photo.url, width: photo.width, height: photo.height, alt: place.name }] : undefined;
  const url = placeHref(module, place.id);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "Ruxstar", url, title, description, images },
    twitter: { card: photo ? "summary_large_image" : "summary", title, description },
  };
}
export const appointmentHref = (module: ApptModule, id: string) => `/appointments/${module}/${id}`;
export const deskHref = (module: ApptModule, placeId: string) => `/desk/${module}/${placeId}`;
export const vendorPlaceHref = (module: ApptModule, id: string) => `/vendor/places/${module}/${id}`;
