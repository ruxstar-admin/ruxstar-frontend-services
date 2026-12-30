"use client";

import { useEffect, useEffectEvent, useId, useRef, useState, type RefObject } from "react";
import { Avatar } from "@/components/profile/Avatar";
import { findPeople } from "@/lib/api/social";
import styles from "./social.module.css";

type Found = Awaited<ReturnType<typeof findPeople>>;
const SHOWN = 5;
const WAIT_MS = 180;

/** The @name being typed just before the caret, from its second letter on. */
export function typedMention(text: string, caret: number) {
  const match = /(?:^|[\s(])@([a-z0-9._]{2,30})$/i.exec(text.slice(0, caret));
  return match ? { q: match[1]!, start: caret - match[1]!.length } : null;
}

/**
 * Suggests people while an @name is typed in `field`. Arrow keys move, Enter or Tab picks, Escape closes; a pick completes the
 * username in place. Put it right after the field.
 */
export function Mentions({ field, value, onChange }: { field: RefObject<HTMLTextAreaElement | null>; value: string; onChange: (text: string) => void }) {
  const id = useId();
  const [found, setFound] = useState<{ people: Found; start: number; end: number } | null>(null);
  const [at, setAt] = useState(0);
  const asked = useRef(0);

  useEffect(() => {
    const ask = ++asked.current;
    const timer = setTimeout(() => {
      const el = field.current;
      const typed = el && document.activeElement === el ? typedMention(value, el.selectionStart) : null;
      if (!typed) return setFound(null);
      findPeople(typed.q).then(
        (people) => {
          if (ask !== asked.current) return;
          setAt(0);
          setFound(people.length ? { people: people.slice(0, SHOWN), start: typed.start, end: typed.start + typed.q.length } : null);
        },
        () => ask === asked.current && setFound(null),
      );
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [value, field]);

  const pick = (username: string) => {
    if (!found) return;
    const next = `${value.slice(0, found.start)}${username} ${value.slice(found.end).replace(/^ /, "")}`;
    const el = field.current;
    if (el && el.maxLength > 0 && next.length > el.maxLength) return setFound(null);
    const caret = found.start + username.length + 1;
    setFound(null);
    onChange(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  };

  // Ahead of the field's own keys, so Enter picks a name instead of sending.
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (!found || event.isComposing) return;
    const last = found.people.length - 1;
    if (event.key === "ArrowDown") setAt(at === last ? 0 : at + 1);
    else if (event.key === "ArrowUp") setAt(at === 0 ? last : at - 1);
    else if (event.key === "Enter" || event.key === "Tab") pick(found.people[at]!.username);
    else if (event.key === "Escape") setFound(null);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  const onBlur = useEffectEvent(() => setFound(null));
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    const key = (e: KeyboardEvent) => onKey(e);
    const blur = () => onBlur();
    el.addEventListener("keydown", key);
    el.addEventListener("blur", blur);
    return () => {
      el.removeEventListener("keydown", key);
      el.removeEventListener("blur", blur);
    };
  }, [field]);

  if (!found) return null;
  return (
    <ul className={styles.mentions} role="listbox" aria-label="People to mention">
      {found.people.map((p, i) => (
        <li key={p.id} id={`${id}-${i}`} role="option" aria-selected={i === at} className={styles.mention} onPointerDown={(e) => (e.preventDefault(), pick(p.username))}>
          <Avatar name={p.name} url={p.avatarUrl} size={32} />
          <span className={styles.mentionName}>{p.name}</span>
          <span className={styles.mentionUser}>@{p.username}</span>
        </li>
      ))}
    </ul>
  );
}
