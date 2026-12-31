"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { Button, ButtonLink, Icon, Skeleton, type IconName } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { getAccess, type Access, type ModuleName, type Permission } from "@/lib/api/admin";
import styles from "./console.module.css";

/** `"admin"` sections are for admins only and `"leads"` for them and department heads; the rest need the permission named, or any one of a list. */
type Need = Permission | "admin" | "leads" | null | readonly Permission[];

/** `module`: hidden from staff limited to other modules. `closed`: hidden from staff with a city limit, or with any limit, because nothing in it belongs to one city or module. */
type Section = { href: string; label: string; icon: IconName; need: Need; module?: ModuleName | readonly ModuleName[]; closed?: "city" | "limited" };

/** Filled, these lose the lines drawn inside them. */
const OUTLINE_ONLY: readonly IconName[] = ["clock", "alert", "home"];

/** The same groups as the app's More tab. A group shows only when the person can open something in it. */
const GROUPS: { title: string | null; sections: Section[] }[] = [
  { title: null, sections: [{ href: "/admin", label: "Dashboard", icon: "grid", need: null }] },
  {
    title: "People & safety",
    sections: [
      { href: "/admin/users", label: "People", icon: "user", need: "users.view", closed: "city" },
      { href: "/admin/staff", label: "Staff", icon: "shield", need: "leads" },
      { href: "/admin/approvals", label: "Approvals", icon: "check", need: ["approvals.decide", "modules.manage", "payouts.manage"] },
      { href: "/admin/kyc", label: "Verification", icon: "verified", need: "kyc.view", closed: "city" },
      { href: "/admin/reports", label: "Reports", icon: "flag", need: ["reports.view", "orders.view"] },
      { href: "/admin/objections", label: "Tenant objections", icon: "alert", need: "orders.view", module: "stays" },
      { href: "/admin/complaints", label: "Hostel complaints", icon: "flag", need: "orders.view", module: "stays" },
      { href: "/admin/support", label: "Help tickets", icon: "chat", need: "support.view", closed: "city" },
    ],
  },
  {
    title: "Businesses",
    sections: [
      { href: "/admin/businesses", label: "Businesses", icon: "store", need: "businesses.view" },
      { href: "/admin/events", label: "Events", icon: "calendar", need: "businesses.view", module: "events" },
      { href: "/admin/courses", label: "Courses", icon: "book", need: "businesses.view", module: "coaching" },
      { href: "/admin/grounds", label: "Grounds", icon: "ball", need: "businesses.view", module: "turf" },
      { href: "/admin/sports", label: "Sports list", icon: "ball", need: "businesses.view", module: "turf" },
      { href: "/admin/properties", label: "PGs & hostels", icon: "bed", need: "businesses.view", module: "stays" },
      { href: "/admin/salons", label: "Salons & spas", icon: "scissors", need: "businesses.view", module: "salon" },
      { href: "/admin/clinics", label: "Clinics", icon: "stethoscope", need: "businesses.view", module: "clinic" },
      { href: "/admin/halls", label: "Function halls", icon: "hall", need: "businesses.view", module: "halls" },
      { href: "/admin/gyms", label: "Gyms", icon: "dumbbell", need: "businesses.view", module: "gym" },
      { href: "/admin/facilities", label: "Facilities", icon: "home", need: "businesses.view", module: "stays" },
      { href: "/admin/stores", label: "Local shops", icon: "bag", need: "businesses.view", module: "shop" },
      { href: "/admin/store-products", label: "Shop products", icon: "tag", need: "businesses.view", module: "shop" },
      { href: "/admin/store-orders", label: "Shop orders", icon: "receipt", need: "orders.view", module: "shop" },
      { href: "/admin/grocery-stores", label: "Grocery stores", icon: "bag", need: "businesses.view", module: "grocery" },
      { href: "/admin/grocery-products", label: "Grocery products", icon: "tag", need: "businesses.view", module: "grocery" },
      { href: "/admin/grocery-orders", label: "Grocery orders", icon: "receipt", need: "orders.view", module: "grocery" },
      { href: "/admin/deliveries", label: "Deliveries", icon: "truck", need: "orders.view" },
      { href: "/admin/freelancers", label: "Freelancers", icon: "briefcase", need: "businesses.view", module: "gigs" },
      { href: "/admin/gigs", label: "Gigs", icon: "stack", need: "businesses.view", module: "gigs" },
      { href: "/admin/gig-orders", label: "Freelance orders", icon: "receipt", need: "orders.view", module: "gigs" },
      { href: "/admin/banned-words", label: "Banned categories", icon: "flag", need: "businesses.view", module: ["shop", "grocery"] },
    ],
  },
  {
    title: "Institutions",
    sections: [
      { href: "/admin/institutions", label: "Institutions", icon: "school", need: "institutions.view" },
      { href: "/admin/institution-reps", label: "Representatives", icon: "verified", need: "institutions.view", closed: "city" },
      { href: "/admin/ambassadors", label: "Campus ambassadors", icon: "star", need: "institutions.view", closed: "city" },
      { href: "/admin/share-rules", label: "Share rules", icon: "wallet", need: "institutions.view", closed: "city" },
    ],
  },
  {
    title: "Money",
    sections: [
      { href: "/admin/earnings", label: "Earnings", icon: "chart", need: "payouts.view", closed: "limited" },
      { href: "/admin/payouts", label: "Payouts", icon: "wallet", need: "payouts.view", closed: "limited" },
      { href: "/admin/refunds", label: "Refunds", icon: "wallet", need: "orders.view", closed: "limited" },
      { href: "/admin/hall-deposits", label: "Hall deposits", icon: "hall", need: "orders.view", module: "halls" },
      { href: "/admin/invoices", label: "Invoices", icon: "receipt", need: "orders.view", closed: "limited" },
      { href: "/admin/gst", label: "GST", icon: "receipt", need: "modules.view", closed: "limited" },
      { href: "/admin/coupons", label: "Coupons", icon: "ticket", need: "coupons.view", closed: "limited" },
    ],
  },
  {
    title: "Settings",
    sections: [
      { href: "/admin/modules", label: "Modules", icon: "stack", need: "modules.view", closed: "city" },
      { href: "/admin/audit", label: "Audit log", icon: "clock", need: "audit.view", closed: "limited" },
    ],
  },
];

const AccessContext = createContext<Access | null>(null);

export const allows = (access: Access, need: Need): boolean =>
  need === null ||
  access.admin ||
  (need === "leads" && access.leads) ||
  (typeof need === "string" ? need !== "admin" && need !== "leads" && access.permissions.includes(need) : need.some((p) => access.permissions.includes(p)));

/** Whether a section has anything for someone limited to some modules or cities. */
const within = (access: Access, s: Section): boolean =>
  !(s.closed && access.onlyCities.length > 0) &&
  !(s.closed === "limited" && access.onlyModules.length > 0) &&
  !(s.module && access.onlyModules.length > 0 && ![s.module].flat().some((m) => (access.onlyModules as string[]).includes(m)));

/** What the signed-in person may do in the console. Only inside `AdminFrame`. */
export function useAccess(): Access {
  const access = useContext(AccessContext);
  if (!access) throw new Error("useAccess outside AdminFrame");
  return access;
}

export const useCan = (need: Need) => allows(useAccess(), need);

function NotForYou({ title, body }: { title: string; body: string }) {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.muted}>{body}</p>
      <div>
        <ButtonLink href="/feed" variant="secondary">
          Go to the feed
        </ButtonLink>
      </div>
    </div>
  );
}

/** A section's body, or a short note when this person's access does not include it. */
export function Needs({ need, children }: { need: Need; children: ReactNode }) {
  return useCan(need) ? children : <NotForYou title="Not part of your access" body="Ask a Ruxstar admin if you need this section." />;
}

/** The Ruxstar console: a section list beside the page, or along the top on phones. */
export function AdminFrame({ children }: { children: ReactNode }) {
  const me = useMe();
  const pathname = usePathname();
  const onSignedOut = useOnSignedOut();
  const [access, setAccess] = useState<Access | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const team = !!me && (me.roles.admin || me.roles.ruxstarStaff);

  useEffect(() => {
    if (!team) return;
    let live = true;
    getAccess().then(
      (a) => live && setAccess(a),
      (err) => {
        if (!live || onSignedOut(err)) return;
        setFailed(err);
      },
    );
    return () => {
      live = false;
    };
  }, [team, attempt, onSignedOut]);

  if (me === null || (me && !team)) return <NotForYou title="Ruxstar console" body="This page is for the Ruxstar team." />;

  if (failed) {
    const forbidden = formError(failed).code === "FORBIDDEN";
    if (forbidden) return <NotForYou title="Ruxstar console" body="Your Ruxstar team access has ended. Ask an admin if this is a mistake." />;
    return (
      <div className={styles.failed} role="alert">
        <p>{formError(failed).message}</p>
        <Button
          variant="secondary"
          onClick={() => {
            setFailed(null);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (!access) {
    return (
      <div className={styles.frame} aria-busy>
        <Skeleton height={320} radius={16} />
        <Skeleton height={480} radius={16} />
      </div>
    );
  }

  const groups = GROUPS.map((g) => ({ ...g, sections: g.sections.filter((s) => within(access, s) && (allows(access, s.need) || (s.href === "/admin/approvals" && access.leads))) })).filter((g) => g.sections.length > 0);
  const current = groups
    .flatMap((g) => g.sections)
    .sort((a, b) => b.href.length - a.href.length)
    .find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`));

  return (
    <AccessContext.Provider value={access}>
      <div className={styles.frame}>
        <aside className={styles.side}>
          <div className={styles.who}>
            <span className={styles.kicker}>Ruxstar console</span>
            <span className={styles.role}>{access.title ?? "Staff"}</span>
          </div>
          <nav className={styles.sections} aria-label="Console">
            {groups.map((g) => (
              <div
                key={g.title ?? "home"}
                className={styles.navGroup}
                role={g.title ? "group" : undefined}
                aria-labelledby={g.title ? `console-${g.title.replace(/\W+/g, "-")}` : undefined}
              >
                {g.title && (
                  <span id={`console-${g.title.replace(/\W+/g, "-")}`} className={styles.navHeading}>
                    {g.title}
                  </span>
                )}
                {g.sections.map((s) => (
                  <Link key={s.href} href={s.href} className={styles.section} aria-current={current?.href === s.href ? "page" : undefined}>
                    <Icon name={s.icon} size={20} filled={current?.href === s.href && !OUTLINE_ONLY.includes(s.icon)} />
                    <span>{s.label}</span>
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </aside>
        <div className={styles.body}>{children}</div>
      </div>
    </AccessContext.Provider>
  );
}
