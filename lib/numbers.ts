/** Leaves a typed number as it is, including `.` and `-`, and only limits the length. */
export const keepTyped = (text: string, max = 12) => text.slice(0, max);

/**
 * What is wrong with a number someone typed. The field keeps that text.
 * Blank is allowed when `allowBlank` is set. `whole` is an integer. `rupees` allows two decimal places, including 1.50.
 */
export function numberError(text: string, kind: "whole" | "rupees", opts: { allowBlank?: boolean; min?: number; max?: number } = {}): string | undefined {
  const value = text.trim();
  if (!value) return opts.allowBlank ? undefined : kind === "whole" ? "Enter a whole number" : "Enter an amount";
  if (value.includes("-")) return kind === "whole" ? "Enter a whole number" : "Enter a price of ₹0 or more";
  if (kind === "whole") {
    if (!/^(0|[1-9]\d*)$/.test(value)) return "Enter a whole number";
    const n = Number(value);
    if (opts.min != null && n < opts.min) return `Enter at least ${opts.min}`;
    if (opts.max != null && n > opts.max) return `At most ${opts.max.toLocaleString("en-IN")}`;
    return undefined;
  }
  if (/^\d+\.\d{3,}$/.test(value)) return "Use at most two decimal places";
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(value)) return "Enter rupees, such as 1.50";
  const n = Number(value);
  if (opts.min != null && n < opts.min) return "Enter a price";
  if (opts.max != null && n > opts.max) return `Up to ₹${opts.max.toLocaleString("en-IN")}`;
  return undefined;
}
