"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useChatUnread } from "@/components/chat/use-chat-unread";
import { Avatar } from "@/components/profile/Avatar";
import { ButtonLink, Icon, ToastProvider, type IconName } from "@/components/ui";
import { homeFor, signOut } from "@/lib/api/account";
import { unreadCount } from "@/lib/api/social";
import { getWork } from "@/lib/api/team";
import { inPortal } from "@/lib/vendor-paths";
import { SessionProvider, useMe } from "./session";
import styles from "./Shell.module.css";

interface Tab {
  href: string;
  label: string;
  icon: IconName;
}

const FEED: Tab = { href: "/feed", label: "Feed", icon: "home" };
const DISCOVER: Tab = { href: "/discover", label: "Discover", icon: "store" };
const SEARCH: Tab = { href: "/search", label: "Search", icon: "search" };
const MESSAGES: Tab = { href: "/messages", label: "Messages", icon: "chat" };
const CART: Tab = { href: "/cart", label: "Cart", icon: "bag" };
const SAVED: Tab = { href: "/saved", label: "Saved", icon: "bookmark" };
const WORK: Tab = { href: "/work", label: "Work", icon: "briefcase" };
const ALERTS: Tab = { href: "/notifications", label: "Notifications", icon: "bell" };
const SETTINGS: Tab = { href: "/account", label: "Settings", icon: "shield" };

/** Beside the search box at the top; down the left side; and, on phones, along the bottom. */
const TOP = [MESSAGES, CART, ALERTS];
const SIDE = [FEED, DISCOVER, SAVED, WORK];
const BOTTOM = [FEED, DISCOVER, SEARCH, MESSAGES, SAVED, WORK, ALERTS];

const CONSOLE_TAB: Tab = { href: "/admin", label: "Admin", icon: "grid" };

/** Pages seen in the signed-in site since it loaded. One means the visitor arrived here from outside. */
let visits = 0;
let lastPath: string | null = null;

function useCountVisits() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname === lastPath) return;
    lastPath = pathname;
    visits++;
  }, [pathname]);
}

/** Back within Ruxstar, or to the feed when the page was opened from a link elsewhere. */
export function useBack() {
  const router = useRouter();
  return useCallback(() => (visits > 1 ? router.back() : router.push("/feed")), [router]);
}

/** Where the switch goes back to in the portal, for this visit. */
let lastPortalPath = "/vendor";

/** Vendors only: on is the vendor portal, off is the rest of Ruxstar. The tabs stay the same either way. */
function PortalSwitch() {
  const router = useRouter();
  const pathname = usePathname();
  const on = inPortal(pathname);
  if (on) lastPortalPath = pathname;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className={styles.portal}
      title={on ? "Leave the vendor portal" : "Open the vendor portal"}
      onClick={() => router.push(on ? "/feed" : lastPortalPath)}
    >
      <span className={styles.portalTrack} aria-hidden>
        <span className={styles.portalKnob} />
      </span>
      Vendor portal
    </button>
  );
}

const offerCount = () => getWork().then((work) => work.invites.length);

/** Polls gently: on every page change and when the tab comes back into view. */
function useCount(signedIn: boolean, fetch: () => Promise<number>) {
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    const load = () => fetch().then((n) => live && setCount(n), () => undefined);
    load();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [signedIn, pathname, fetch]);

  return signedIn ? count : 0;
}

/** Finds people and vendors from any page. The search page has its own box, so this one steps aside there. */
function TopSearch() {
  const router = useRouter();
  const [text, setText] = useState("");
  const find = (e: FormEvent) => {
    e.preventDefault();
    const q = text.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
    setText("");
  };
  return (
    <form className={styles.search} role="search" onSubmit={find}>
      <Icon name="search" size={18} />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search people and vendors"
        aria-label="Search people and vendors"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={40}
      />
    </form>
  );
}

function SignOutButton({ side }: { side?: boolean }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const leave = async () => {
    setLeaving(true);
    try {
      await signOut();
      router.replace("/signin");
    } catch {
      setLeaving(false);
    }
  };
  return (
    <button type="button" className={side ? `${styles.tab} ${styles.sideOut}` : styles.signOut} onClick={() => void leave()} disabled={leaving}>
      {side && (
        <span className={styles.icon}>
          <Icon name="arrow-right" size={24} />
        </span>
      )}
      <span className={side ? styles.tabLabel : undefined}>{leaving ? "Signing out…" : "Sign out"}</span>
    </button>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const me = useMe();
  const pathname = usePathname();
  const unread = useCount(!!me, unreadCount);
  const offers = useCount(!!me, offerCount);
  const chats = useChatUnread(!!me);
  const profileHref = me ? `/u/${me.username}` : "/signin";
  const team = !!me && (me.roles.admin || me.roles.ruxstarStaff);
  const withConsole = (tabs: Tab[]) => (team ? [CONSOLE_TAB, ...tabs] : tabs);

  const tab = (t: Tab) => {
    const active =
      pathname === t.href ||
      ([CONSOLE_TAB, MESSAGES, WORK, CART, SETTINGS].includes(t) && pathname.startsWith(`${t.href}/`)) ||
      (t.href === "/discover" && pathname.startsWith("/b/"));
    const count =
      t.href === "/notifications" ? unread : t.href === "/messages" ? chats.unread + chats.requests : t.href === "/work" ? offers : 0;
    const badge = count > 0 ? (count > 9 ? "9+" : String(count)) : null;
    const badgeLabel = t.href === "/work" ? `${badge} job ${count === 1 ? "offer" : "offers"}` : `${badge} unread`;
    return (
      <Link key={t.href} href={t.href} className={styles.tab} title={t.label} aria-current={active ? "page" : undefined}>
        <span className={styles.icon}>
          <Icon name={t.icon} filled={active && t.icon !== "search"} size={24} />
          {badge && (
            <span className={styles.badge} aria-label={badgeLabel}>
              {badge}
            </span>
          )}
        </span>
        <span className={styles.tabLabel}>{t.label}</span>
      </Link>
    );
  };

  const profile = (
    <Link href={profileHref} className={styles.tab} title="Profile" aria-current={pathname === profileHref ? "page" : undefined}>
      <span className={styles.icon}>{me ? <Avatar name={me.name} url={me.avatarUrl} size={28} /> : <Icon name="user" />}</span>
      <span className={styles.tabLabel}>Profile</span>
    </Link>
  );
  /** The portals have a menu of their own beside this one, so it keeps to icons there. */
  const slim = inPortal(pathname) || pathname === "/admin" || pathname.startsWith("/admin/");

  return (
    <>
      <header className={styles.bar}>
        <Link href={me ? homeFor(me) : "/"} className="brand">
          <img src="/logo.svg" width={30} height={30} alt="" />
          <span>ruxstar</span>
        </Link>
        {me === null ? (
          <div className={styles.guest}>
            <ButtonLink href={`/signin?next=${encodeURIComponent(pathname)}`} variant="ghost">
              Sign in
            </ButtonLink>
            <ButtonLink href={`/signup?next=${encodeURIComponent(pathname)}`}>Join Ruxstar</ButtonLink>
          </div>
        ) : (
          <>
            {pathname !== "/search" && <TopSearch />}
            <div className={styles.end}>
              <nav className={styles.top} aria-label="Messages, cart and notifications" data-ready={me ? true : undefined}>
                {TOP.map(tab)}
              </nav>
              {me?.roles.vendor && <PortalSwitch />}
              <SignOutButton />
            </div>
          </>
        )}
      </header>
      {me === null ? (
        <main className={styles.main}>{children}</main>
      ) : (
        <>
          <div className={styles.layout} data-slim={slim || undefined}>
            <nav className={styles.side} aria-label="Main" data-ready={me ? true : undefined}>
              {withConsole(SIDE).map(tab)}
              {profile}
              {tab(SETTINGS)}
              <SignOutButton side />
            </nav>
            <main className={styles.main}>{children}</main>
          </div>
          <nav className={styles.bottom} aria-label="Main" data-ready={me ? true : undefined}>
            {withConsole(BOTTOM).map(tab)}
            {profile}
          </nav>
        </>
      )}
    </>
  );
}

/** The signed-in website: search and alerts on top, the menu on the left (a bottom bar on phones), session and toasts. */
export function Shell({ children }: { children: ReactNode }) {
  useCountVisits();
  return (
    <SessionProvider>
      <ToastProvider>
        <div className={styles.page}>
          <Frame>{children}</Frame>
        </div>
      </ToastProvider>
    </SessionProvider>
  );
}
