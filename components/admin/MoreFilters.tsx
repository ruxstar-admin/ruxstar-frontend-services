"use client";

import { useEffect, useRef, useState } from "react";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { Input } from "@/components/ui";
import { DateRange, dayParam, reversed } from "@/components/vendor/DateRange";
import { MODULE_LABEL } from "@/app/(social)/admin/modules/labels";
import type { Business, BusinessFilter, PeopleFilter } from "@/lib/api/admin";
import growth from "./growth.module.css";

export const BUSINESS_KINDS: Business["module"][] = ["pod", "events", "coaching", "stays", "turf", "shop", "grocery", "gigs", "salon", "clinic", "halls", "gym"];

const ROLES = [
  { value: "", label: "Everyone" },
  { value: "customer", label: "Customers" },
  { value: "vendor", label: "Vendors" },
  { value: "delivery", label: "Delivery partners" },
] as const;

const SEGMENTS = [
  { value: "", label: "All vendors" },
  { value: "new", label: "New: live in the last 30 days" },
  { value: "active", label: "Active: sold in the last 30 days" },
  { value: "quiet", label: "Quiet: no sales for 30 days" },
] as const;

type Params = Pick<URLSearchParams, "get">;
const oneOf = <T extends string>(value: string | null, options: readonly { value: T | "" }[]) => (value && options.some((o) => o.value === value) ? (value as T) : undefined);
const words = (value: string | null, most: number) => (value && value.trim().length >= 2 ? value.trim().slice(0, most) : undefined);

/** Drops what isn't set, so an address without filters asks for everything. */
const set = <T extends object>(values: T) => Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)) as T;

function daysOf(params: Params) {
  const days = { from: dayParam(params.get("from")), to: dayParam(params.get("to")) };
  return reversed(days) ? {} : days;
}

/** The filters in the address bar, wrong values left out. */
export const peopleFilter = (params: Params): PeopleFilter =>
  set({
    ...daysOf(params),
    city: words(params.get("city"), 60),
    college: words(params.get("college"), 80),
    role: oneOf(params.get("role"), ROLES) as PeopleFilter["role"],
    interest: BUSINESS_KINDS.find((m) => m === params.get("interest")),
  });
export const vendorFilter = (params: Params): BusinessFilter =>
  set({ ...daysOf(params), city: words(params.get("city"), 60), segment: oneOf(params.get("segment"), SEGMENTS) as BusinessFilter["segment"] });

/** A text filter that waits for a pause in typing. */
function TextFilter({ label, value, most, hint, onChange }: { label: string; value: string; most: number; hint?: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  // Going back, or a filter cleared elsewhere, shows here too; what is still being typed stays.
  if (value !== seen) {
    setSeen(value);
    if (!value || !text.trim().startsWith(value)) setText(value);
  }
  const type = (next: string) => {
    setText(next);
    clearTimeout(wait.current);
    const word = next.trim();
    if (word !== value && word.length !== 1) wait.current = setTimeout(() => onChange(word), 400);
  };
  return <Input label={label} hint={hint} value={text} maxLength={most} autoComplete="off" onChange={(e) => type(e.target.value)} />;
}

/** The less-used filters of People and Businesses, kept in the address bar. Same as the app. */
export function MoreFilters({ list, params, onChange }: { list: "people" | "businesses"; params: Params; onChange: (changes: Record<string, string>) => void }) {
  const people = list === "people";
  const on = Object.keys(people ? peopleFilter(params) : vendorFilter(params)).length;
  const [open, setOpen] = useState(on > 0);
  return (
    <details className={growth.more} open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{on ? `More filters, ${on} on` : "More filters"}</summary>
      <FilterRow label="Kind">
        {people ? (
          <>
            <FilterSelect label="Kind" value={(params.get("role") ?? "") as (typeof ROLES)[number]["value"]} options={ROLES} onChange={(role) => onChange({ role })} />
            <FilterSelect
              label="Interested in"
              value={params.get("interest") ?? ""}
              options={[{ value: "", label: "Anything" }, ...BUSINESS_KINDS.map((m) => ({ value: m as string, label: MODULE_LABEL[m] }))]}
              onChange={(interest) => onChange({ interest })}
            />
          </>
        ) : (
          <FilterSelect label="Vendors" value={(params.get("segment") ?? "") as (typeof SEGMENTS)[number]["value"]} options={SEGMENTS} onChange={(segment) => onChange({ segment })} />
        )}
      </FilterRow>
      <div className={growth.filters}>
        <TextFilter label="City" value={params.get("city") ?? ""} most={60} hint={people ? "The city on their profile" : undefined} onChange={(city) => onChange({ city })} />
        {people && <TextFilter label="College" value={params.get("college") ?? ""} most={80} hint="The start of its name. Finds confirmed students." onChange={(college) => onChange({ college })} />}
      </div>
      <p className={growth.head}>{people ? "Joined between" : "Added between"}</p>
      <DateRange
        from={dayParam(params.get("from"))}
        to={dayParam(params.get("to"))}
        onChange={(days) => onChange({ from: days.from ?? "", to: days.to ?? "", ...(people ? { joined: "" } : {}) })}
      />
    </details>
  );
}
