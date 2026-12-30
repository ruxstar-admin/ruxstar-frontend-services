/** What the dashboard's cards say. The app has the same words. */

const INDIA = "Asia/Kolkata";
/** The day in India, `YYYY-MM-DD`. */
export const indiaDay = (iso: string) => dayKey(new Date(iso));
const dayKey = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: INDIA });

/** "Today, 6:00 pm", "Tomorrow", "Fri, 2 Jan, 6:00 pm": in India time. `time` is null for something any time that day. */
export function whenText(day: string, time: string | null, now = new Date()): string {
  const name =
    day === dayKey(now)
      ? "Today"
      : day === dayKey(new Date(now.getTime() + 86_400_000))
        ? "Tomorrow"
        : new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  if (!time) return name;
  return `${name}, ${new Date(time).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: INDIA })}`;
}

/** "By today, 6:00 pm" or "Overdue since Mon, 28 Dec, 6:00 pm"; nothing without a deadline. */
export function dueText({ dueAt, overdue }: { dueAt: string | null; overdue: boolean }, now = new Date()): string | null {
  if (!dueAt) return null;
  const when = whenText(dayKey(new Date(dueAt)), dueAt, now);
  return `${overdue ? "Overdue since" : "By"} ${when.replace(/^To/, "to")}`;
}

/** "Cotton T-shirt (M), Mug and 3 more". */
export function stockText({ count, items }: { count: number; items: { product: string; variant: string | null }[] }): string {
  const names = items.map((i) => (i.variant ? `${i.product} (${i.variant})` : i.product));
  const more = count - names.length;
  return more > 0 ? `${names.join(", ")} and ${more} more` : names.join(", ");
}

export const highlightText = ({ value, of }: { value: number; of: number | null }) => (of === null ? String(value) : `${value} of ${of}`);
