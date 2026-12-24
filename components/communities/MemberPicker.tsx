"use client";

import { useCallback, useState } from "react";
import { Avatar } from "@/components/profile/Avatar";
import { usePages } from "@/components/social/use-pages";
import { Button, Icon, Input } from "@/components/ui";
import { Failed, Loading } from "@/components/vendor/parts";
import { communityMembers } from "@/lib/api/communities";
import { institutionStudents } from "@/lib/api/institutions";
import type { Page } from "@/lib/api/social";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

export interface Picked {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
}

/** Choose up to `max` of a community's members, newest first. */
export function MemberPicker({ communityId, ...rest }: { communityId: string; picked: Picked[]; max: number; onChange: (picked: Picked[]) => void }) {
  const load = useCallback((cursor?: string) => communityMembers(communityId, cursor), [communityId]);
  return <PeoplePicker load={load} {...rest} />;
}

/** Choose up to `max` of a college's linked students, newest first. */
export function StudentPicker({ institutionId, ...rest }: { institutionId: string; picked: Picked[]; max: number; onChange: (picked: Picked[]) => void }) {
  const load = useCallback(
    async (cursor?: string): Promise<Page<Picked>> => {
      const page = await institutionStudents(institutionId, cursor);
      return { items: page.items.map((link) => link.user), nextCursor: page.nextCursor };
    },
    [institutionId],
  );
  return <PeoplePicker load={load} {...rest} />;
}

/** Narrowed by name among those loaded. With `max` 1 a pick replaces the one before. */
function PeoplePicker({
  load,
  picked,
  max,
  onChange,
}: {
  load: (cursor?: string) => Promise<Page<Picked>>;
  picked: Picked[];
  max: number;
  onChange: (picked: Picked[]) => void;
}) {
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages(load);
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const ids = new Set(picked.map((p) => p.id));
  const shown = items.filter((m) => !ids.has(m.id) && (!term || m.name.toLowerCase().includes(term) || !!m.username?.toLowerCase().includes(term)));
  const full = max > 1 && picked.length >= max;

  const pick = (m: Picked) => onChange(max === 1 ? [m] : [...picked, m]);

  return (
    <div className={vendor.form}>
      {picked.length > 0 && (
        <ul className={vendor.chips} aria-label="Chosen">
          {picked.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className={vendor.chip}
                aria-label={`Remove ${p.name}`}
                onClick={() => onChange(picked.filter((x) => x.id !== p.id))}
              >
                {p.name} <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Input label="Find someone" value={q} placeholder="Name or username" onChange={(e) => setQ(e.target.value)} />
      {loading ? (
        <Loading rows={2} />
      ) : error && items.length === 0 ? (
        <Failed error={error} onRetry={reload} />
      ) : (
        <ul className={styles.list}>
          {shown.map((m) => (
            <li key={m.id} className={vendor.row}>
              <Avatar name={m.name} url={m.avatarUrl} size={36} />
              <span className={vendor.rowText}>
                <span className={vendor.rowTitle}>{m.name}</span>
                {m.username && <span className={vendor.muted}>@{m.username}</span>}
              </span>
              <Button variant="secondary" disabled={full} onClick={() => pick(m)}>
                Choose
              </Button>
            </li>
          ))}
          {shown.length === 0 && <li className={vendor.muted}>{term ? "No one loaded matches. Show more, or try another name." : "No one else to choose."}</li>}
        </ul>
      )}
      {hasMore && (
        <div>
          <Button variant="ghost" loading={loadingMore} onClick={more}>
            Show more people
          </Button>
        </div>
      )}
      {full && <p className={vendor.faint}>{`That's ${max}, the most it can have. Remove one to choose someone else.`}</p>}
    </div>
  );
}
