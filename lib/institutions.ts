import type { TagTone } from "@/components/ui";
import type { InstitutionStatus, InstitutionType, RepStatus, StudentLink } from "@/lib/api/institutions";
import { money } from "@/lib/api/shops";

export const NAME_MIN = 3;
export const NAME_MAX = 120;
export const CITY_MAX = 60;
export const ADDRESS_MAX = 300;
export const ABOUT_MAX = 2000;
export const WEBSITE_MAX = 200;
export const REG_MAX = 60;
export const DESIGNATION_MAX = 80;
export const EMAIL_MAX = 120;
export const PROOF_MIN = 5;
export const PROOF_MAX = 1000;
export const PROOF_PHOTOS_MAX = 4;
export const ROLL_MAX = 40;
export const COURSE_MAX = 80;
export const REASON_MAX = 300;
/** The API keeps photos at most 1440 px on the long side. */
export const PROOF_PHOTO_SIDE = 1440;
/** Logos are square; covers are wide. */
export const LOGO_SIDE = 512;
export const COVER_SIDE = 1440;
export const COVER_ASPECT = 3;

export const TYPE_LABEL: Record<InstitutionType, string> = {
  school: "School",
  college: "College",
  university: "University",
  coaching: "Coaching institute",
  other: "Other",
};
export const TYPES = Object.keys(TYPE_LABEL) as InstitutionType[];

export const STATUS_LABEL: Record<InstitutionStatus, { label: string; tone: TagTone }> = {
  pending: { label: "Waiting for Ruxstar", tone: "warning" },
  verified: { label: "Verified", tone: "success" },
  rejected: { label: "Not verified", tone: "danger" },
  suspended: { label: "On hold", tone: "danger" },
};

export const REP_LABEL: Record<RepStatus, { label: string; tone: TagTone }> = {
  pending: { label: "Waiting for Ruxstar", tone: "warning" },
  verified: { label: "Verified", tone: "success" },
  rejected: { label: "Not verified", tone: "danger" },
  revoked: { label: "Access taken away", tone: "danger" },
};

/** Where each kind of purchase was made, for statement lines. */
const MODULE_LABEL: Record<string, string> = {
  pod: "Printing",
  events: "Event tickets",
  coaching: "Coaching",
  turf: "Grounds",
  stays: "PGs and hostels",
  shop: "Local shops",
  grocery: "Groceries",
  gigs: "Freelancers",
  salon: "Salons",
  clinic: "Clinics",
  halls: "Function halls",
  gym: "Gyms",
};
export const moduleLabel = (module: string) => MODULE_LABEL[module] ?? module;

type Linked = { id: string; communityId: string | null };

/** Its college community once Ruxstar verified it; before that, the page that shows it waiting. */
export const institutionHref = (i: Linked) => (i.communityId ? `/communities/${i.communityId}` : `/institutions/${i.id}`);
export type ManagePage =
  | "edit"
  | "proof"
  | "representatives"
  | "requests"
  | "students"
  | "clubs"
  | "club-proposals"
  | "ambassadors"
  | "welcome-kit"
  | "certificates"
  | "earnings";

/** Under its college community once there is one; editing and your proof also work before, while Ruxstar checks it. */
const manageRoot = (i: Linked) => (i.communityId ? `/communities/${i.communityId}/manage` : `/institutions/${i.id}/manage`);
export const manageHref = (i: Linked, page?: ManagePage) => `${manageRoot(i)}${page ? `/${page}` : ""}`;
export const statementHref = (i: Linked, month: string) => `${manageRoot(i)}/statements/${month}`;

/** "School · Hyderabad". */
export const cardLine = (i: { type: InstitutionType; city: string }) => `${TYPE_LABEL[i.type]} · ${i.city}`;

export const plural = (n: number, word: string, many = `${word}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? word : many}`;

/** "December 2026" from "2026-12". */
export const monthText = (month: string) =>
  new Date(`${month}-15T12:00:00+05:30`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** "+₹120", "−₹40". */
export const signedMoney = (paise: number) => `${paise > 0 ? "+" : paise < 0 ? "−" : ""}${money(Math.abs(paise))}`;

/** "2 years", "18 months", "45 days". */
export function windowText(days: number): string {
  if (days % 365 === 0) return plural(days / 365, "year");
  if (days % 30 === 0) return plural(days / 30, "month");
  return plural(days, "day");
}

/** "Roll 21CS104 · B.Tech CSE · Year 2", or null when they gave none. */
export function studentDetails(s: Pick<StudentLink, "rollNo" | "course" | "year">): string | null {
  const parts = [s.rollNo ? `Roll ${s.rollNo}` : null, s.course, s.year ? `Year ${s.year}` : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/** An address on the web, or null when it doesn't look like one. Adds https:// when it was left out. */
export function websiteOf(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  const url = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  return /^https?:\/\/\S+\.\S+$/.test(url) ? url : null;
}

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
