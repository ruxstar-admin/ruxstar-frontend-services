import {
  CERT_DESCRIPTION_MAX,
  CERT_TITLE_MIN,
  RECORD_PDF_MAX_BYTES,
  type BulkRow,
  type CorrectInput,
  type IssueInput,
  type RecordKind,
  type RecordMarks,
  type RepCertificate,
} from "./api/colleges";
import { isoDate, type Column } from "./csv";

export const KINDS: { value: RecordKind; label: string; title: string; course: string }[] = [
  { value: "certificate", label: "Certificate", title: "Winner, Hackathon 2026", course: "Event or course" },
  { value: "marksheet", label: "Marksheet", title: "Semester 4 marksheet", course: "Course" },
  { value: "achievement", label: "Achievement", title: "Best Cityscape", course: "Event or course" },
  { value: "academic_review", label: "Academic review", title: "Final year project review", course: "Course or project" },
];
export const KIND = Object.fromEntries(KINDS.map((k) => [k.value, k])) as Record<RecordKind, (typeof KINDS)[number]>;
export const kindLabel = (kind: RecordKind) => KIND[kind].label;

/** "82 / 100 · Grade A · 82%". */
export function marksText(m: Pick<RecordMarks, "score" | "maxScore" | "grade"> & { percentage?: number | null }): string {
  return [m.maxScore ? `${m.score} / ${m.maxScore}` : m.score, m.grade && `Grade ${m.grade}`, m.percentage != null && `${m.percentage}%`]
    .filter(Boolean)
    .join(" · ");
}

export interface SubjectDraft {
  name: string;
  score: string;
  maxScore: string;
  grade: string;
}

/** A record as typed, for issuing and for correcting one. */
export interface RecordDraft {
  kind: RecordKind;
  title: string;
  description: string;
  issuedOn: string;
  period: string;
  eventOrCourse: string;
  score: string;
  maxScore: string;
  grade: string;
  percentage: string;
  subjects: SubjectDraft[];
  feedback: string;
  internalNotes: string;
}

export const NO_SUBJECT: SubjectDraft = { name: "", score: "", maxScore: "", grade: "" };

export const recordDraft = (issuedOn: string, c?: RepCertificate): RecordDraft => ({
  kind: c?.kind ?? "certificate",
  title: c?.title ?? "",
  description: c?.description ?? "",
  issuedOn: c?.issuedOn ?? issuedOn,
  period: c?.period ?? "",
  eventOrCourse: c?.eventOrCourse ?? "",
  score: c?.marks?.score ?? "",
  maxScore: c?.marks?.maxScore ?? "",
  grade: c?.marks?.grade ?? "",
  percentage: c?.marks?.percentage?.toString() ?? "",
  subjects: c?.marks?.subjects.map((s) => ({ name: s.name, score: s.score, maxScore: s.maxScore ?? "", grade: s.grade ?? "" })) ?? [],
  feedback: c?.feedback ?? "",
  internalNotes: c?.internalNotes ?? "",
});

/** Marks belong on marksheets and reviews; other kinds keep any they already have. */
export const takesMarks = (d: RecordDraft) => d.kind === "marksheet" || d.kind === "academic_review" || d.score !== "" || d.subjects.length > 0;

const usedSubjects = (d: RecordDraft) => d.subjects.filter((s) => s.name.trim() || s.score.trim() || s.maxScore.trim() || s.grade.trim());

export type RecordProblems = Partial<Record<keyof RecordDraft, string>>;

export function recordProblems(d: RecordDraft, today: string): RecordProblems {
  const found: RecordProblems = {};
  if (d.title.trim().length < CERT_TITLE_MIN) found.title = `At least ${CERT_TITLE_MIN} characters.`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.issuedOn)) found.issuedOn = "Pick the date.";
  else if (d.issuedOn > today) found.issuedOn = "Today or before.";
  if (!d.score.trim() && (d.kind === "marksheet" || d.maxScore.trim() || d.grade.trim() || d.percentage.trim() || usedSubjects(d).length > 0)) {
    found.score = "Give the total marks or result.";
  }
  if (d.percentage.trim() && !goodPercentage(d.percentage)) found.percentage = "0 to 100.";
  if (usedSubjects(d).some((s) => !s.name.trim() || !s.score.trim())) found.subjects = "Each subject needs a name and marks.";
  if (d.kind === "academic_review" && !d.feedback.trim()) found.feedback = "Write the review the student will read.";
  return found;
}

const goodPercentage = (text: string) => {
  const n = Number(text.trim().replace(/%$/, ""));
  return Number.isFinite(n) && n >= 0 && n <= 100;
};
const percentageOf = (text: string) => (text.trim() ? Number(text.trim().replace(/%$/, "")) : null);

const contentOf = (d: RecordDraft) => ({
  kind: d.kind,
  title: d.title.trim(),
  description: d.description.trim(),
  issuedOn: d.issuedOn,
  period: d.period.trim() || null,
  eventOrCourse: d.eventOrCourse.trim() || null,
  marks: d.score.trim()
    ? {
        score: d.score.trim(),
        maxScore: d.maxScore.trim() || null,
        grade: d.grade.trim() || null,
        percentage: percentageOf(d.percentage),
        subjects: usedSubjects(d).map((s) => ({ name: s.name.trim(), score: s.score.trim(), maxScore: s.maxScore.trim() || null, grade: s.grade.trim() || null })),
      }
    : null,
  feedback: d.feedback.trim() || null,
  internalNotes: d.internalNotes.trim() || null,
});

export const issueInput = (d: RecordDraft, to: { issuerId: string; userId: string; fileId?: string; pdfFileId?: string }): IssueInput => ({ ...contentOf(d), ...to });

/** Only what changed, so the history says what the correction was. */
export function changesOf(before: RepCertificate, d: RecordDraft): Omit<CorrectInput, "reason"> {
  const was = contentOf(recordDraft(before.issuedOn, before));
  const now = contentOf(d);
  return Object.fromEntries(
    (Object.keys(now) as (keyof typeof now)[]).filter((k) => JSON.stringify(now[k]) !== JSON.stringify(was[k])).map((k) => [k, now[k]]),
  );
}

export function pdfProblem(file: File): string | null {
  if (file.type !== "application/pdf") return "Pick a PDF.";
  if (file.size === 0) return "That file is empty.";
  if (file.size > RECORD_PDF_MAX_BYTES) return "That file is over 15 MB.";
  return null;
}

// Many at once, from a spreadsheet.

export type BulkColumn =
  | "rollNo"
  | "kind"
  | "title"
  | "issuedOn"
  | "period"
  | "eventOrCourse"
  | "score"
  | "maxScore"
  | "grade"
  | "percentage"
  | "description"
  | "feedback"
  | "internalNotes";

export const BULK_COLUMNS: Column<BulkColumn>[] = [
  { key: "rollNo", label: "Roll number", also: ["roll", "roll no"], required: true, max: 40, example: "23CS001" },
  { key: "kind", label: "Type", also: ["record type"], max: 40, example: "Marksheet" },
  { key: "title", label: "Title", required: true, max: 200, example: "Semester 4 marksheet" },
  { key: "issuedOn", label: "Issue date", also: ["date", "issued on"], required: true, max: 20, example: "2026-12-01" },
  { key: "period", label: "Period", max: 100, example: "Semester 4" },
  { key: "eventOrCourse", label: "Course or event", also: ["course", "event", "event or course"], max: 160, example: "B.Tech CSE" },
  { key: "score", label: "Marks", also: ["total"], max: 40, example: "412" },
  { key: "maxScore", label: "Out of", also: ["max marks", "maximum marks"], max: 40, example: "500" },
  { key: "grade", label: "Grade", max: 20, example: "A" },
  { key: "percentage", label: "Percentage", max: 10, example: "82.4" },
  { key: "description", label: "Details", max: CERT_DESCRIPTION_MAX, example: "" },
  { key: "feedback", label: "Feedback for the student", also: ["shared feedback"], max: 2000, example: "Strong in algorithms." },
  { key: "internalNotes", label: "Internal notes", also: ["notes"], max: 2000, example: "" },
];

/** What the API reads for each row, or the first row it would refuse outright. */
export function bulkRows(rows: Partial<Record<BulkColumn, string>>[]): { rows: BulkRow[]; problem: string | null } {
  const out: BulkRow[] = [];
  for (const [i, r] of rows.entries()) {
    const bad = (problem: string) => ({ rows: [], problem: `Row ${i + 1}: ${problem}` });
    if (!r.score && (r.maxScore || r.grade || r.percentage)) return bad("give the Marks too when there is an Out of, Grade or Percentage.");
    if (r.percentage && !goodPercentage(r.percentage)) return bad("Percentage has to be 0 to 100.");
    const kind = r.kind?.trim().toLowerCase().replace(/[\s-]+/g, "_");
    out.push({
      ...(r.rollNo ? { rollNo: r.rollNo } : {}),
      ...(kind ? { kind: kind === "review" ? "academic_review" : kind } : {}),
      ...(r.title ? { title: r.title } : {}),
      ...(r.issuedOn ? { issuedOn: isoDate(r.issuedOn) } : {}),
      ...(r.description ? { description: r.description } : {}),
      ...(r.period ? { period: r.period } : {}),
      ...(r.eventOrCourse ? { eventOrCourse: r.eventOrCourse } : {}),
      ...(r.score
        ? { marks: { score: r.score, maxScore: r.maxScore ?? null, grade: r.grade ?? null, percentage: percentageOf(r.percentage ?? "") } }
        : {}),
      ...(r.feedback ? { feedback: r.feedback } : {}),
      ...(r.internalNotes ? { internalNotes: r.internalNotes } : {}),
    });
  }
  return { rows: out, problem: null };
}

const FIELD_LABEL: Record<string, string> = {
  kind: "Type",
  title: "Title",
  issuedOn: "Issue date",
  period: "Period",
  eventOrCourse: "Course or event",
  description: "Details",
  userId: "Student",
  rollNo: "Roll number",
};
/** The API's row errors name its own fields; say them the way the template does. */
export const rowError = (error: string) =>
  error
    .replace(/^kind must be .*/, "Type has to be Certificate, Marksheet, Achievement or Academic review")
    .replace(/^Provide userId or rollNo$/, "Give the roll number")
    .replace(/; pass userId instead$/, ". Issue theirs one at a time")
    .replace(/^(\w+) must/, (all, field: string) => (FIELD_LABEL[field] ? `${FIELD_LABEL[field]} must` : all));
