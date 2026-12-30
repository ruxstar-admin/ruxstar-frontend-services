import type { DeskToken, MyToken, QueueHead, TokenAction } from "@/lib/api/appointments";

/** How often an open queue checks itself. */
export const QUEUE_REFRESH_MS = 20_000;
export const EMERGENCY_TEXT = "In an emergency, don’t wait for a token. Call 112 or go to the nearest hospital.";

const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
export const waitText = (minutes: number) =>
  minutes <= 0 ? "No wait right now" : minutes < 60 ? `About ${minutes} min wait` : `About ${Math.floor(minutes / 60)} hr${minutes % 60 ? ` ${minutes % 60} min` : ""} wait`;
export const headText = (q: Pick<QueueHead, "current" | "waiting" | "waitMinutes">) =>
  [q.current ? `Now seeing ${q.current}` : "Nobody called yet", `${q.waiting} waiting`, waitText(q.waitMinutes)].join(" · ");
/** What a customer's own token means right now. */
export function myTokenText(t: Pick<MyToken, "status" | "ahead" | "waitMinutes">): string {
  if (t.status === "called") return "It’s your turn now.";
  if (t.status === "skipped") return "You were skipped. Ask at the desk to be put back in the queue.";
  if (t.ahead === 0) return "You’re next.";
  return `${people(t.ahead)} ahead of you. ${waitText(t.waitMinutes)}.`;
}
/** The waiting token Next will call. */
export const nextOf = (tokens: DeskToken[]) => tokens.find((t) => t.status === "waiting") ?? null;
/** What the desk can do with a token besides calling it. */
export const TOKEN_ACTIONS: Record<DeskToken["status"], { action: TokenAction; label: string }[]> = {
  called: [
    { action: "recall", label: "Call again" },
    { action: "skip", label: "Skip" },
    { action: "done", label: "Finish" },
  ],
  waiting: [
    { action: "urgent", label: "Urgent" },
    { action: "skip", label: "Skip" },
    { action: "cancel", label: "Remove" },
  ],
  skipped: [
    { action: "recall", label: "Bring back" },
    { action: "cancel", label: "Remove" },
  ],
  done: [],
  cancelled: [],
};
export const actionsOf = (t: DeskToken) => TOKEN_ACTIONS[t.status].filter((a) => !(a.action === "urgent" && t.urgent));
/** Whole numbers inside the API's limits, or what is wrong. */
export function rulesProblem(perDay: number, minutes: number): string | null {
  if (!Number.isInteger(perDay) || perDay < 1 || perDay > 200) return "Online tokens a day must be 1 to 200.";
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) return "Minutes for each person must be 1 to 120.";
  return null;
}
