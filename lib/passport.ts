import type { IconName } from "@/components/ui";
import type { RecordKind } from "./api/colleges";
import type { Passport, PassportEntry, PassportSection, PassportTimelineItem, PublicPassport } from "./api/passport";

export const TITLE_MIN = 2;
export const LINE_MAX = 120;
export const DESCRIPTION_MAX = 2000;
export const TAGS_MAX = 15;
export const TAG_MAX = 40;
export const URL_MAX = 500;
export const FILE_MAX_BYTES = 15 * 1024 * 1024;
export const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];

interface SectionInfo {
  value: PassportSection;
  label: string;
  icon: IconName;
  /** Shown while the section is empty. */
  line: string;
  /** What the form calls the entry's three lines here. */
  title: string;
  organization: string;
  subtitle: string;
}

/** In the order the Passport shows them. */
export const SECTIONS: SectionInfo[] = [
  { value: "education", label: "Education", icon: "school", line: "Schools, colleges and courses.", title: "Course or degree", organization: "School or college", subtitle: "Field of study" },
  { value: "career", label: "Career", icon: "briefcase", line: "Jobs, internships and volunteering.", title: "Role", organization: "Company or organisation", subtitle: "Type of work" },
  { value: "skills", label: "Skills", icon: "star", line: "What you're good at.", title: "Skill", organization: "Where you learned it", subtitle: "Level" },
  { value: "achievements", label: "Achievements", icon: "flag", line: "Awards, ranks and milestones.", title: "Achievement", organization: "Given by", subtitle: "Rank or award" },
  { value: "projects", label: "Projects", icon: "stack", line: "Things you built or worked on.", title: "Project name", organization: "Made for or with", subtitle: "Your role" },
  { value: "portfolio", label: "Portfolio", icon: "image", line: "Work you want to show, with a link or file.", title: "Title", organization: "Client or organisation", subtitle: "Kind of work" },
];
export const SECTION = Object.fromEntries(SECTIONS.map((s) => [s.value, s])) as Record<PassportSection, SectionInfo>;

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** Passport dates are calendar dates, YYYY-MM-DD. */
export const dateText = (date: string) => day.format(new Date(`${date}T00:00:00Z`));

/** "1 Aug 2023 – Present"; empty when the entry has no dates. */
export function rangeText({ startDate, endDate, ongoing }: Pick<PassportEntry, "startDate" | "endDate" | "ongoing">): string {
  if (ongoing) return startDate ? `${dateText(startDate)} – Present` : "Ongoing";
  if (startDate && endDate && startDate !== endDate) return `${dateText(startDate)} – ${dateText(endDate)}`;
  const only = endDate ?? startDate;
  return only ? dateText(only) : "";
}

/** One line of the sections and My Journey, for your own Passport and someone else's. */
export type PassportRow = Pick<
  PassportTimelineItem,
  "id" | "itemType" | "section" | "title" | "organization" | "subtitle" | "startDate" | "endDate" | "ongoing" | "status" | "hasAttachment"
> & {
  /** Where it sits in My Journey. Null for a shared entry without dates. */
  date: string | null;
  /** What an institution issued; null for your own entries. */
  recordKind: RecordKind | null;
  /** On your profile now; null on someone else's Passport, where everything is. */
  onProfile: boolean | null;
};

/** Certificates have their own switch, so they can be on the profile while the Passport is private. */
export const ownRows = (passport: Passport): PassportRow[] =>
  passport.timeline.map((item) => ({
    ...item,
    onProfile: item.itemType === "record" ? item.shown && item.status === "valid" : item.shown && passport.privacy.visibility === "selected",
  }));

export function publicRows(passport: PublicPassport): PassportRow[] {
  const entries = passport.entries.map(
    (e): PassportRow => ({ ...e, itemType: "entry", recordKind: null, status: "active", hasAttachment: false, date: e.endDate ?? e.startDate, onProfile: null }),
  );
  const records = passport.certificates.map(
    (c): PassportRow => ({
      id: c.id,
      itemType: "record",
      recordKind: c.kind,
      // As the API files them in your own Passport.
      section: c.kind === "achievement" ? "achievements" : "education",
      title: c.title,
      organization: c.college.name,
      subtitle: c.issuer.name,
      startDate: c.issuedOn,
      endDate: null,
      ongoing: false,
      status: "valid",
      hasAttachment: false,
      date: c.issuedOn,
      onProfile: null,
    }),
  );
  return [...entries, ...records].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

/** My Journey's years, newest first; entries without a date come last. */
export function byYear(rows: PassportRow[]): { year: string; rows: PassportRow[] }[] {
  const years: { year: string; rows: PassportRow[] }[] = [];
  for (const row of rows) {
    const year = row.date?.slice(0, 4) ?? "No date";
    const last = years.at(-1);
    if (last?.year === year) last.rows.push(row);
    else years.push({ year, rows: [row] });
  }
  return years;
}

export interface EntryDraft {
  section: PassportSection;
  title: string;
  organization: string;
  subtitle: string;
  description: string;
  startDate: string;
  endDate: string;
  ongoing: boolean;
  url: string;
  tags: string;
  shown: boolean;
}

export const draftOf = (section: PassportSection, entry?: PassportEntry): EntryDraft => ({
  section,
  title: entry?.title ?? "",
  organization: entry?.organization ?? "",
  subtitle: entry?.subtitle ?? "",
  description: entry?.description ?? "",
  startDate: entry?.startDate ?? "",
  endDate: entry?.endDate ?? "",
  ongoing: entry?.ongoing ?? false,
  url: entry?.url ?? "",
  tags: entry?.tags.join(", ") ?? "",
  shown: entry?.shown ?? false,
});

const tagsOf = (text: string) => text.split(",").map((t) => t.trim()).filter(Boolean);

/** "ruxstar.com" becomes "https://ruxstar.com". */
const withScheme = (url: string) => (url && !/^[a-z][a-z\d+.-]*:/i.test(url) ? `https://${url}` : url);

const goodLink = (url: string) => {
  if (!/^https?:\/\/\S+$/.test(url)) return false;
  try {
    return new URL(url).hostname.includes(".");
  } catch {
    return false;
  }
};

export const inputOf = (d: EntryDraft) => ({
  section: d.section,
  title: d.title.trim(),
  organization: d.organization.trim() || null,
  subtitle: d.subtitle.trim() || null,
  description: d.description.trim(),
  startDate: d.startDate || null,
  endDate: d.ongoing ? null : d.endDate || null,
  ongoing: d.ongoing,
  url: withScheme(d.url.trim()) || null,
  tags: tagsOf(d.tags),
  shown: d.shown,
});

const oddYear = (date: string) => date !== "" && (date < "1900-01-01" || date > "2100-12-31");

export type DraftProblems = Partial<Record<keyof EntryDraft, string>>;

/** What to fix before saving, by field; the API applies the same rules. */
export function draftProblems(d: EntryDraft): DraftProblems {
  const input = inputOf(d);
  const problems: DraftProblems = {};
  if (input.title.length < TITLE_MIN) problems.title = `Use at least ${TITLE_MIN} characters.`;
  if (oddYear(d.startDate)) problems.startDate = "Check the year.";
  if (!d.ongoing && oddYear(d.endDate)) problems.endDate = "Check the year.";
  else if (input.startDate && input.endDate && input.endDate < input.startDate) problems.endDate = "The end can't be before the start.";
  if (input.url && (!goodLink(input.url) || input.url.length > URL_MAX)) problems.url = "Enter a link like https://example.com.";
  if (input.tags.length > TAGS_MAX) problems.tags = `Use up to ${TAGS_MAX} tags.`;
  else if (input.tags.some((t) => t.length > TAG_MAX)) problems.tags = `Keep each tag to ${TAG_MAX} characters.`;
  return problems;
}

export function fileProblem(file: File): string | null {
  if (!FILE_TYPES.includes(file.type)) return "Pick a PDF, JPEG or PNG.";
  if (file.size === 0) return "That file is empty.";
  if (file.size > FILE_MAX_BYTES) return "That file is over 15 MB.";
  return null;
}
