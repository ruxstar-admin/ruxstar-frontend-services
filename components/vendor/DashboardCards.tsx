"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { hrefOf } from "@/app/(social)/notifications/screen";
import { Icon, Tag, type IconName } from "@/components/ui";
import { MODULE_LABEL } from "@/lib/api/shops";
import type { Business } from "@/lib/api/vendor";
import { orderCounts, stockAlerts, vendorAlerts, vendorHighlights, vendorTodo, vendorUpcoming, type TodoItem } from "@/lib/api/vendor-dashboard";
import { STORE_KIND } from "@/lib/store";
import { SELLS, vendorOrderHref } from "@/lib/vendor-links";
import { dueText, highlightText, stockText, whenText } from "@/lib/vendor-dashboard";
import { Failed } from "./parts";
import { useLoad, type Loaded } from "./use-load";
import styles from "./vendor.module.css";

const POLL_MS = 15_000;

function Row({ href, icon, title, line, tag }: { href: string; icon: IconName; title: string; line: string; tag?: ReactNode }) {
  return (
    <li>
      <Link href={href} className={styles.row}>
        <Icon name={icon} size={20} />
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>{title}</span>
          <span className={styles.rowLine}>{line}</span>
        </span>
        {tag}
        <Icon name="chevron-right" size={18} />
      </Link>
    </li>
  );
}

/** A headed list. Nothing while it first loads or when it is empty; a failure says so instead of looking empty. */
function Section<T>({ title, loaded, children }: { title: string; loaded: Loaded<T>; children: (data: T) => ReactNode }) {
  if (loaded.error && !loaded.data) {
    return (
      <>
        <h2 className={styles.overline}>{title}</h2>
        <Failed error={loaded.error} onRetry={loaded.reload} />
      </>
    );
  }
  const body = loaded.data ? children(loaded.data) : null;
  if (!body) return null;
  return (
    <>
      <h2 className={styles.overline}>{title}</h2>
      {body}
    </>
  );
}

const TODO_ICON: Record<TodoItem["kind"], IconName> = { accept: "bag", deliver: "clock", return: "bag", sending: "alert", visit: "calendar", payout: "wallet" };

function todoHref(t: TodoItem) {
  if (t.kind === "payout" || !t.module) return "/vendor/payments";
  if (t.kind === "visit") return `/desk/halls/${t.listingId}`;
  return vendorOrderHref(t.module, t.id, t.listingId);
}

/** Everything on the dashboard that changes through the day, for one business or all of them. */
export function DashboardCards({ business, businesses }: { business?: string; businesses: Business[] }) {
  const [tick, setTick] = useState(0);
  const sells = businesses.some((b) => SELLS.has(b.module));
  const counts = useLoad(() => orderCounts(business), String(tick));
  const alerts = useLoad(vendorAlerts, String(tick));
  // The rest reload only when an order moved or there is news, or on coming back to the page.
  const [visit, setVisit] = useState(0);
  const stamp = `${visit}:${counts.data?.new}:${counts.data?.active}:${alerts.data?.[0]?.id}`;
  const todo = useLoad(() => vendorTodo(business), stamp);
  const highlights = useLoad(() => vendorHighlights(business), stamp);
  const upcoming = useLoad(() => vendorUpcoming(business), stamp);
  const stock = useLoad(() => stockAlerts(business), stamp);

  useEffect(() => {
    const look = () => document.visibilityState === "visible" && setTick((n) => n + 1);
    const back = () => {
      if (document.visibilityState !== "visible") return;
      setTick((n) => n + 1);
      setVisit((n) => n + 1);
    };
    const timer = setInterval(look, POLL_MS);
    document.addEventListener("visibilitychange", back);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, []);

  const unpriced = businesses.filter((b) => b.status === "live" && b.pod?.unpriced.length);

  return (
    <>
      <Section title="Needs you now" loaded={todo}>
        {({ total, items }) =>
          items.length ? (
            <>
              <ul className={styles.rows}>
                {items.slice(0, 5).map((t) => (
                  <Row
                    key={`${t.kind}:${t.id}`}
                    href={todoHref(t)}
                    icon={TODO_ICON[t.kind]}
                    title={[t.title, t.business].filter(Boolean).join(" · ")}
                    line={[t.next, dueText(t)].filter(Boolean).join(" · ")}
                    tag={t.overdue ? <Tag tone="danger">Overdue</Tag> : undefined}
                  />
                ))}
              </ul>
              {total > 5 && <p className={styles.faint}>{`And ${total - 5} more. Finish these to see the next ones.`}</p>}
            </>
          ) : null
        }
      </Section>

      {sells && (
        <Section title="Orders" loaded={counts}>
          {(c) => (
            <div className={styles.tiles}>
              {(
                [
                  ["new", "New", c.new],
                  ["active", "In progress", c.active],
                ] as const
              ).map(([view, label, value]) => (
                <Link key={view} href={`/vendor/orders?view=${view}`} className={styles.tile}>
                  <span className={styles.tileValue}>{value}</span>
                  <span className={styles.tileLabel}>
                    {label}
                    <Icon name="chevron-right" size={16} />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Section>
      )}

      <Section title="At a glance" loaded={highlights}>
        {(list) =>
          list.length ? (
            <ul className={styles.rows}>
              {list.map(({ module, lines }) => {
                const own = businesses.filter((b) => b.module === module);
                return (
                  <Row
                    key={module}
                    href={own.length === 1 ? `/vendor/businesses/${own[0]!.id}` : "/vendor/businesses"}
                    icon="grid"
                    title={own.length === 1 ? own[0]!.name : MODULE_LABEL[module]}
                    line={lines.map((l) => `${l.label}: ${highlightText(l)}`).join(" · ")}
                  />
                );
              })}
            </ul>
          ) : null
        }
      </Section>

      <Section title="Coming up" loaded={upcoming}>
        {(list) =>
          list.length ? (
            <ul className={styles.rows}>
              {list.slice(0, 5).map((u) => (
                <Row
                  key={`${u.id}:${u.startsAt}`}
                  href={vendorOrderHref(u.module, u.id, u.listingId)}
                  icon="calendar"
                  title={`${whenText(u.day, u.startsAt)} · ${u.title}`}
                  line={[u.detail, u.business].filter(Boolean).join(" · ")}
                />
              ))}
            </ul>
          ) : businesses.some((b) => !SELLS.has(b.module) && b.module !== "gigs" && b.module !== "gym") ? (
            <p className={styles.muted}>Nothing booked for the next 14 days.</p>
          ) : null
        }
      </Section>

      <Section title={business ? "Latest news, all businesses" : "Latest news"} loaded={alerts}>
        {(list) =>
          list.length ? (
            <ul className={styles.rows} aria-live="polite">
              {list.map((n) => (
                <Row key={n.id} href={hrefOf(n) ?? "/notifications"} icon="bell" title={n.title} line={n.body} tag={n.read ? undefined : <Tag tone="success">New</Tag>} />
              ))}
            </ul>
          ) : null
        }
      </Section>

      <Section title="Stock to refill" loaded={stock}>
        {(list) =>
          list.length ? (
            <ul className={styles.rows}>
              {list.flatMap((s) =>
                (["out", "low"] as const)
                  .filter((k) => s[k].count > 0)
                  .map((k) => (
                    <Row
                      key={`${s.business.id}:${k}`}
                      href={`${STORE_KIND[s.module].deskProducts(s.business.id)}?stock=${k}`}
                      icon={k === "out" ? "alert" : "bag"}
                      title={`${s.business.name}: ${s[k].count} ${k === "out" ? "sold out" : "running low"}`}
                      line={stockText(s[k])}
                    />
                  )),
              )}
            </ul>
          ) : null
        }
      </Section>

      {unpriced.length > 0 && (
        <>
          <h2 className={styles.overline}>Prices to set</h2>
          <ul className={styles.rows}>
            {unpriced.map((b) => (
              <Row
                key={b.id}
                href={`/vendor/businesses/${b.id}/prices`}
                icon="edit"
                title={b.name}
                line={`${b.pod!.unpriced.length} of ${b.pod!.products.length} products need a price. Customers can't order them until then.`}
              />
            ))}
          </ul>
        </>
      )}
    </>
  );
}
