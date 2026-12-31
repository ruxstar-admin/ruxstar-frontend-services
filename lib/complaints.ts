import type { ComplaintTopic } from "./api/stays";

export const TOPIC_LABEL: Record<ComplaintTopic, string> = {
  water: "Water",
  electricity: "Electricity",
  cleaning: "Cleaning",
  food: "Food",
  internet: "Internet",
  repairs: "Repairs",
  safety: "Safety",
  other: "Something else",
};
export const TOPICS = (Object.keys(TOPIC_LABEL) as ComplaintTopic[]).map((value) => ({ value, label: TOPIC_LABEL[value] }));
export const COMPLAINT_TEXT = { min: 5, max: 500 };

/** How full a ground's day was: "12 of 40 slots booked · 30%". */
export const occupancyText = (d: { slots: number; booked: number }) =>
  d.slots ? `${d.booked} of ${d.slots} slots booked · ${Math.round((d.booked / d.slots) * 100)}%` : "Closed";
