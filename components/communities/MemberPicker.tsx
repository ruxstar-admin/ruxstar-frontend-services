"use client";

import { useCallback, useEffect, useState } from "react";
import { Avatar } from "@/components/profile/Avatar";
import { usePages } from "@/components/social/use-pages";
import { Button, Icon, Input } from "@/components/ui";
import { Failed, Loading } from "@/components/vendor/parts";
import { communityMembers } from "@/lib/api/communities";
import { institutionStudents, STUDENT_QUERY_MAX, type StudentStatusFilter } from "@/lib/api/institutions";
import type { Page } from "@/lib/api/social";
import { studentDetails } from "@/lib/institutions";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

export interface Picked {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  /** A line under the name, like their course and year. */
  detail?: string;
}

type Props = { picked: Picked[]; max: number; onChange: (picked: Picked[]) => void };

/** Choose up to `max` of a community's members, newest first, narrowed by name among those loaded. */
export function MemberPicker({ communityId, ...rest }: Props & { communityId: string }) {
  const load = useCallback((_q: string, cursor?: string) => communityMembers(communityId, cursor), [communityId]);
  return <PeoplePicker load={load} placeholder="Name or username" {...rest} />;
}

/**
 * Choose up to `max` of a college's students, newest first, found by name, username or roll number. `status` is `active`
 * for linked students only, or `all` to take former ones too. `except` leaves one person out.
 */
export function StudentPicker({ institutionId, status, except, ...rest }: Props & { institutionId: string; status: StudentStatusFilter; except?: string }) {
  const load = useCallback(
    async (q: string, cursor?: string): Promise<Page<Picked>> => {
      const page = await institutionStudents(institutionId, cursor, { q: q || undefined, status });
      return {
        items: page.items.filter((link) => link.user.id !== except).map((link) => ({
          ...link.user,
          detail: [studentDetails(link), link.status === "ended" && "former student"].filter(Boolean).join(" · ") || undefined,
        })),
        nextCursor: page.nextCursor,
      };
    },
    [institutionId, status, except],
  );
  return <PeoplePicker load={load} server placeholder="Name, username or roll number" {...rest} />;
}

function Found({
  load,
  q,
  filter,
  picked,
  full,
  onPick,
}: {
  load: (q: string, cursor?: string) => Promise<Page<Picked>>;
  q: string;
  filter: string;
  picked: Picked[];
  full: boolean;
  onPick: (p: Picked) => void;
}) {
  const loadPage = useCallback((cursor?: string) => load(q, cursor), [load, q]);
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages(loadPage);
  const ids = new Set(picked.map((p) => p.id));
  // Someone linked to a college twice is a row for each link.
  const seen = new Set<string>();
  const shown = items.filter((m) => {
    if (ids.has(m.id) || seen.has(m.id)) return false;
    seen.add(m.id);
    return !filter || m.name.toLowerCase().includes(filter) || !!m.username?.toLowerCase().includes(filter);
  });

  if (loading) return <Loading rows={2} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  return (
    <>
      <ul className={styles.list}>
        {shown.map((m) => (
          <li key={m.id} className={vendor.row}>
            <Avatar name={m.name} url={m.avatarUrl} size={36} />
            <span className={vendor.rowText}>
              <span className={vendor.rowTitle}>{m.name}</span>
              {(m.username || m.detail) && <span className={vendor.muted}>{[m.username && `@${m.username}`, m.detail].filter(Boolean).join(" · ")}</span>}
            </span>
            <Button variant="secondary" disabled={full} onClick={() => onPick(m)}>
              Choose
            </Button>
          </li>
        ))}
        {shown.length === 0 && (
          <li className={vendor.muted}>
            {q ? "No one matches. Try another name." : filter ? "No one loaded matches. Show more, or try another name." : "No one else to choose."}
          </li>
        )}
      </ul>
      {hasMore && (
        <div>
          <Button variant="ghost" loading={loadingMore} onClick={more}>
            Show more people
          </Button>
        </div>
      )}
    </>
  );
}

/** With `server` the search goes to the API; otherwise it narrows those loaded. With `max` 1 a pick replaces the one before. */
function PeoplePicker({
  load,
  server = false,
  placeholder,
  picked,
  max,
  onChange,
}: Props & { load: (q: string, cursor?: string) => Promise<Page<Picked>>; server?: boolean; placeholder: string }) {
  const [q, setQ] = useState("");
  const term = q.trim();
  const [asked, setAsked] = useState("");
  const full = max > 1 && picked.length >= max;

  useEffect(() => {
    if (!server) return;
    const timer = setTimeout(() => setAsked(term), 300);
    return () => clearTimeout(timer);
  }, [server, term]);

  return (
    <div className={vendor.form}>
      {picked.length > 0 && (
        <ul className={vendor.chips} aria-label="Chosen">
          {picked.map((p) => (
            <li key={p.id}>
              <button type="button" className={vendor.chip} aria-label={`Remove ${p.name}`} onClick={() => onChange(picked.filter((x) => x.id !== p.id))}>
                {p.name} <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Input
        label="Find someone"
        type="search"
        value={q}
        maxLength={server ? STUDENT_QUERY_MAX : undefined}
        placeholder={placeholder}
        onChange={(e) => setQ(e.target.value)}
      />
      <Found
        key={server ? asked : ""}
        load={load}
        q={server ? asked : ""}
        filter={server ? "" : term.toLowerCase()}
        picked={picked}
        full={full}
        onPick={(m) => onChange(max === 1 ? [m] : [...picked, m])}
      />
      {full && <p className={vendor.faint}>{`That's ${max}, the most it can have. Remove one to choose someone else.`}</p>}
    </div>
  );
}
