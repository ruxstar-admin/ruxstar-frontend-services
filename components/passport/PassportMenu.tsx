"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/components/social/session";
import { Button, ButtonLink, Icon, useToast, type IconName } from "@/components/ui";
import { PassportDialog } from "./views";
import menu from "@/components/social/PostCard.module.css";
import styles from "./passport.module.css";

const LINKS: { href: string; icon: IconName; label: string }[] = [
  { href: "/passport/access", icon: "clock", label: "Access history" },
  { href: "/passport/shares", icon: "lock", label: "Revoke access" },
  { href: "/passport/institutions", icon: "school", label: "Manage institutions" },
];

/** Your profile, which shows what you chose for everyone, or a link to chosen items for a while. */
function Share({ sharing, onClose }: { sharing: boolean; onClose: () => void }) {
  const me = useMe();
  const [note, setNote] = useState<string | null>(null);
  if (!me) return null;
  const url = `${window.location.origin}/u/${me.username ?? me.id}#passport`;

  const send = async () => {
    if (navigator.share) return void (await navigator.share({ title: `${me.name} on Ruxstar`, url }).catch(() => undefined));
    await navigator.clipboard.writeText(url).then(
      () => setNote("Link copied."),
      () => setNote(url),
    );
  };

  return (
    <PassportDialog title="Share your Passport" onClose={onClose}>
      <div className={styles.section}>
        <h3 className={styles.privacyTitle}>Chosen items, for a while</h3>
        <p className={styles.muted}>A private QR code and link to the records you pick. It expires by itself and you can revoke it.</p>
        <div>
          <ButtonLink href="/passport/shares/new">Generate temporary QR</ButtonLink>
        </div>
      </div>
      <div className={styles.section}>
        <h3 className={styles.privacyTitle}>Your profile</h3>
        <p className={styles.muted}>
          {sharing ? "Anyone with the link sees the entries and certificates you marked to show." : "Your Passport entries are private, so people see only certificates you marked to show."}
        </p>
        <div>
          <Button variant="secondary" icon={<Icon name="share" size={18} />} onClick={() => void send()}>
            Share profile link
          </Button>
        </div>
        {note && (
          <p className={styles.muted} role="status">
            {note}
          </p>
        )}
      </div>
    </PassportDialog>
  );
}

/** The Passport's three dots: temporary QR, privacy, sharing, who looked, and taking access back. */
export function PassportMenu({ sharing }: { sharing: boolean }) {
  const [open, setOpen] = useState(false);
  const [share, setShare] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === "Escape") {
          setOpen(false);
          trigger.current?.focus();
        }
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (!step || !list.current) return;
        event.preventDefault();
        const items = [...list.current.querySelectorAll<HTMLElement>('[role="menuitem"]')];
        items[(items.indexOf(document.activeElement as HTMLElement) + step + items.length) % items.length]?.focus();
      } else if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const privacy = () => {
    setOpen(false);
    const heading = document.getElementById("passport-privacy");
    heading?.scrollIntoView({ block: "center" });
    heading?.focus({ preventScroll: true });
  };

  return (
    <div className={menu.menuRoot} ref={root}>
      <button
        ref={trigger}
        type="button"
        className={menu.iconButton}
        aria-label="Passport options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="more" size={20} />
      </button>
      {open && (
        <div ref={list} className={menu.menu} role="menu" aria-label="Passport options">
          <Link href="/passport/shares/new" role="menuitem" className={menu.menuItem}>
            <Icon name="grid" size={18} /> Generate temporary QR
          </Link>
          <button type="button" role="menuitem" className={menu.menuItem} onClick={privacy}>
            <Icon name="shield" size={18} /> Privacy
          </button>
          <button
            type="button"
            role="menuitem"
            className={menu.menuItem}
            onClick={() => {
              setOpen(false);
              setShare(true);
            }}
          >
            <Icon name="share" size={18} /> Share
          </button>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} role="menuitem" className={menu.menuItem}>
              <Icon name={l.icon} size={18} /> {l.label}
            </Link>
          ))}
        </div>
      )}
      {share && <Share sharing={sharing} onClose={() => setShare(false)} />}
    </div>
  );
}
