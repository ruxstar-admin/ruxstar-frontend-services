import {
  checkProfile,
  EMPTY_PROFILE,
  listOf,
  type Business,
  type BusinessCatalog,
  type BusinessMissing,
  type BusinessModule,
  type BusinessTypeInfo,
  type ProfileField,
  type ProfileValues,
} from "./api/vendor";

type BusinessType = BusinessTypeInfo["id"];

/** Adding a business, start to finish. */
export const SIGNUP_STEPS = ["Business type", "Basic details", "Setup", "Review and publish"] as const;

export const SETUP_LABEL: Record<BusinessMissing, string> = {
  photo: "Cover photo",
  phone: "Phone number",
  location: "Location",
  gstin: "GSTIN",
  products: "Products you print",
  area: "Where you deliver",
  pricing: "Prices",
};

/** How much of what it needs to be published is there, and what comes next. Null when it needs nothing. */
export function setupScore(b: Pick<Business, "setup">) {
  const total = b.setup.length;
  if (!total) return null;
  const done = b.setup.filter((s) => s.done).length;
  return { done, total, percent: Math.round((done / total) * 100), next: b.setup.find((s) => !s.done)?.item ?? null };
}

/** "3 of 6 done · Next: Prices" */
export function setupLine(b: Pick<Business, "setup">): string {
  const score = setupScore(b);
  if (!score?.next) return "Ready to publish";
  return `${score.done} of ${score.total} done · Next: ${SETUP_LABEL[score.next]}`;
}

/** Which of the four steps a draft is on. */
export const draftStep = (b: Pick<Business, "missing">) => (b.missing.length ? 2 : 3);

const NEED: Record<ProfileField, string> = {
  name: "the business name",
  phone: "a 10-digit phone number",
  state: "the state",
  city: "the city",
  pincode: "a correct PIN code",
  description: "a shorter description",
  doorNo: "the door number",
  building: "the building",
  street: "the street",
  area: "the area",
};

/** What the form still needs, said beside its button. Null when nothing is. */
export function needLine(values: ProfileValues, more: string[] = []): string | null {
  const needs = [...(Object.keys(checkProfile(values)) as ProfileField[]).map((f) => `add ${NEED[f]}`), ...more];
  return needs.length ? `To continue, ${listOf(needs)}.` : null;
}

/** Checked on leaving a field: only what was typed and can't be right. Empty fields wait for the button. */
export const problemOnLeaving = (field: ProfileField, values: ProfileValues): string | undefined => (values[field].trim() ? checkProfile(values)[field] : undefined);

/** What the location is for, by category. */
export const addressNote = (module: BusinessModule): string =>
  module === "events"
    ? "This is your business address, not an event venue, and it goes on your invoices. Each event gets its own venue, or a link when it is online."
    : "It goes on your invoices. Riders and customers who collect an order see it too.";

/** A business being added, as typed. */
export interface SignupDraft {
  module: BusinessModule | null;
  type: BusinessType | null;
  values: ProfileValues;
}

/** Where to pick up a saved one: a category that has closed or a type that has gone is chosen again. */
export function resumeDraft(draft: SignupDraft | null, categories: BusinessCatalog["categories"]): SignupDraft {
  if (!draft) return { module: null, type: null, values: EMPTY_PROFILE };
  const category = categories.find((c) => c.module === draft.module && c.signupsOpen);
  const type = category?.types.find((t) => t.id === draft.type);
  return { module: category?.module ?? null, type: type?.id ?? null, values: draft.values };
}

/** Saves what is typed a moment after typing stops, one save at a time and in order. */
export function draftSaver<T>(save: (body: T) => Promise<unknown>, wait = 1500) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let waiting: { body: T } | null = null;
  let running: Promise<unknown> = Promise.resolve();
  let stopped = false;
  /** Saves what is waiting now; it fails when that save does. */
  const flush = (): Promise<unknown> => {
    clearTimeout(timer);
    if (!waiting) return running;
    const { body } = waiting;
    waiting = null;
    const next = running.then(() => save(body));
    running = next.catch(() => undefined);
    return next;
  };
  return {
    queue(body: T) {
      if (stopped) return;
      waiting = { body };
      clearTimeout(timer);
      timer = setTimeout(() => void flush().catch(() => undefined), wait);
    },
    flush,
    /** Drops what is waiting and lets a save on its way finish, so none lands after the business is created. */
    stop() {
      stopped = true;
      waiting = null;
      clearTimeout(timer);
      return running;
    },
    resume() {
      stopped = false;
    },
  };
}

/** The page where an item is filled in. */
export const setupHref = (id: string, item: BusinessMissing | null) => {
  const home = `/vendor/businesses/${id}`;
  if (item === "photo") return `${home}#photos`;
  if (item === "products" || item === "area") return `${home}/products`;
  if (item === "pricing") return `${home}/prices`;
  return item ? `${home}/details` : home;
};
