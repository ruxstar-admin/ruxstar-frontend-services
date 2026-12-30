"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useState } from "react";
import { Needs, useCan } from "@/components/admin/AdminFrame";
import { Failed, MoreFailed, Rows, styles } from "@/components/admin/parts";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, Icon, Skeleton, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { auditCsv, auditLog, type AuditEntry, type AuditFilter } from "@/lib/api/admin";
import { saveFile } from "@/lib/api/private-files";
import { ago, exact, istDate } from "@/lib/time";
import { MODULE_LABEL } from "../modules/labels";
import { WhoFilter } from "./who";
import { isDate, isWhen, WHEN, whenRange, type When } from "./when";

const ACTIONS: Record<string, string> = {
  "kyc.approve": "Approved verification",
  "kyc.reject": "Sent verification back",
  "kyc.reopen": "Reopened verification",
  "report.keep": "Kept a reported post",
  "post.remove": "Removed a post",
  "user_report.dismiss": "Dismissed reports about someone",
  "user.suspend": "Put an account on hold",
  "user.unlock": "Unlocked an account",
  "user.sign_out": "Signed an account out everywhere",
  "user.password_reset": "Reset their password",
  "user.password_change": "Changed their password",
  "user.delete": "Deleted their account",
  "admin.grant": "Made an admin",
  "staff.grant": "Added to staff",
  "staff.update": "Changed staff access",
  "staff.revoke": "Removed from staff",
  "approval.ask": "Asked for a second person's approval",
  "approval.approve": "Approved a change",
  "approval.reject": "Rejected a change",
  "audit.export": "Downloaded the audit log",
  "module_settings.update": "Changed module settings",
  "module_settings.tester_add": "Added a module tester",
  "module_settings.tester_remove": "Removed a module tester",
  "business.publish": "Published a business",
  "business.suspend": "Put a business on hold",
  "business.restore": "Lifted a hold on a business",
  "payout_method.set": "Set where they get paid",
  "pod_order.status": "Moved a print order on",
  "pod_order.problem": "Reported a problem with a print order",
  "pod_order.refund": "Refunded part of a print order",
  "pod_order.settle": "Settled a print order problem",
  "pod_order.release": "Released a shop's share early",
  "delivery.assign": "Sent an order for delivery",
  "delivery.cancel": "Cancelled a delivery",
  "delivery.automatic": "Sent an order automatically",
  "delivery.courier_booked": "Courier booked automatically, paid from the shop's share",
  "delivery.courier_cancelled": "Courier cancelled, charge given back to the shop",
  "delivery.courier": "Sent an order by courier, or changed its tracking",
  "delivery.courier_delivered": "Marked a courier's parcel delivered",
  "delivery.courier_back": "Took an order back from its courier",
  "delivery.ask_shop": "Asked a shop to deliver an order itself",
  "payout.request": "Asked for a withdrawal",
  "payout.check": "Checked a withdrawal with Cashfree",
  "coupon.create": "Created a coupon",
  "coupon.update": "Changed a coupon",
  "review.create": "Reviewed an order",
  "review.update": "Changed a review",
  "review.delete": "Deleted a review",
  "review.reply": "Replied to a review",
  "review.reply_delete": "Took down a reply to a review",
  "review_report.keep": "Kept a reported review",
  "review.remove": "Removed a review",
  "post.create": "Posted",
  "business.update": "Changed a business's details",
  "business.catalog": "Changed a shop's products and prices",
  "business.photo_add": "Added a business photo",
  "business.photo_remove": "Removed a business photo",
  "business.open": "Opened a shop",
  "business.close": "Closed a shop",
  "team.invite": "Invited someone to a team",
  "team.update": "Changed a team member's access",
  "team.remove": "Removed someone from a team",
  "team.leave": "Left a team",
  "team.join": "Joined a team",
  "team.decline": "Turned down a team invite",
  "support.reply": "Replied to a help ticket",
  "support.note": "Added a note to a help ticket",
  "support.update": "Changed a help ticket",
  "support.settings": "Changed help reply-by times",
  "freelancer.start": "Started freelancing",
  "freelancer.update": "Changed a freelancer profile",
  "gig.create": "Made a gig",
  "gig.update": "Changed a gig's details",
  "gig.delete": "Deleted a gig",
  "gig.publish": "Published a gig",
  "gig.pause": "Paused a gig",
  "gig.take_down": "Took a gig down",
  "gig_quote.withdraw": "Withdrew a custom offer",
  "gig_order.accept": "Accepted a freelance order",
  "gig_order.deliver": "Delivered a freelance order",
  "gig_order.approve": "Approved a delivery",
  "gig_order.revision": "Asked for changes",
  "gig_order.dispute": "Reported a problem with a freelance order",
  "gig_order.decide": "Decided a freelance problem",
  "gig_order.cancel": "Cancelled a freelance order",
};

const AREA_LABEL: Record<string, string> = {
  account: "Accounts",
  kyc: "Verification",
  social: "Posts",
  ruxstar: "Staff",
  vendor: "Vendor",
  support: "Help desk",
  ...MODULE_LABEL,
};

const show = (value: unknown) => (value === undefined || value === null ? "—" : typeof value === "string" ? value : JSON.stringify(value));

function Entry({ e }: { e: AuditEntry }) {
  const [open, setOpen] = useState(false);
  const canSeePeople = useCan("users.view");
  const changes = Object.entries(e.diff);
  const who = e.actor.kind === "system" ? "Ruxstar" : (e.actor.name ?? "Someone");
  const target =
    e.target.type === "user" && canSeePeople ? (
      <Link href={`/admin/users/${e.target.id}`}>account {e.target.id.slice(-6)}</Link>
    ) : e.target.type === "post" ? (
      <Link href={`/p/${e.target.id}`}>post {e.target.id.slice(-6)}</Link>
    ) : (
      `${e.target.type.replace(/_/g, " ")} ${e.target.id.slice(-6)}`
    );

  return (
    <li className={styles.item} data-open={open || undefined}>
      <button type="button" className={styles.row} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className={styles.whoRow}>
          <span className={styles.name}>{ACTIONS[e.action] ?? e.action}</span>
          <span className={`${styles.muted} ${styles.line}`}>
            {who}
            {e.actor.username ? ` (@${e.actor.username})` : ""} · {AREA_LABEL[e.module] ?? e.module}
          </span>
        </span>
        {e.actor.kind !== "user" && <Tag tone={e.actor.kind === "admin" ? "solid" : "neutral"}>{e.actor.kind === "admin" ? "Admin" : e.actor.kind === "staff" ? "Staff" : "System"}</Tag>}
        <time className={styles.time} dateTime={e.at} title={exact(e.at)}>
          {ago(e.at)}
        </time>
        <Icon name="chevron-down" size={20} className={styles.chevron} />
      </button>
      {open && (
        <div className={styles.detail}>
          <p className={styles.muted}>
            {exact(e.at)} · on {target}
            {e.ip ? ` · from ${e.ip}` : ""}
          </p>
          {changes.length > 0 ? (
            <dl className={styles.diff}>
              {changes.map(([field, c]) => (
                <div key={field}>
                  <dt>{field}: </dt>
                  <dd>
                    {show(c.from)} → {show(c.to)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className={styles.muted}>No fields changed.</p>
          )}
        </div>
      )}
    </li>
  );
}

function Log({ filter, filtered }: { filter: AuditFilter; filtered: boolean }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => auditLog(filter, cursor), [filter]);
  const { items, loading, loadingMore, hasMore, error, moreFailed, more, reload } = usePages(load);
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Rows count={6} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={styles.empty}>{filtered ? "No entries for these filters" : "Nothing logged yet."}</p>;

  return (
    <ul className={styles.list}>
      {items.map((e) => (
        <Entry key={e.id} e={e} />
      ))}
      {hasMore && <li ref={sentinel} aria-hidden />}
      {moreFailed && <MoreFailed onRetry={more} />}
      {loadingMore && <Skeleton height={72} radius={14} />}
    </ul>
  );
}

export function AuditScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const canSeePeople = useCan("users.view");
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [downloading, setDownloading] = useState(false);
  const ids = { when: useId(), from: useId(), to: useId(), area: useId(), action: useId() };
  const area = params.get("module") ?? "";
  const action = params.get("action") ?? "";
  const target = params.get("target") ?? "";
  const actor = params.get("actor") ?? "";
  const whenParam = params.get("when");
  const when: When = isWhen(whenParam) ? whenParam : "";
  const from = when === "custom" ? (params.get("from") ?? "") : "";
  const to = when === "custom" ? (params.get("to") ?? "") : "";
  const today = istDate();

  const setParams = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const filter: AuditFilter = {
    ...(area ? { module: area } : {}),
    ...(action ? { action } : {}),
    ...(target ? { target } : {}),
    ...(actor ? { actor } : {}),
    ...whenRange(when, from, to),
  };
  const filtered = !!(area || action || target || actor || when);

  async function download() {
    setDownloading(true);
    try {
      saveFile(await auditCsv(filter), "ruxstar-audit-log.csv");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Needs need="audit.view">
      <div className={styles.page}>
        <div className={styles.head}>
          <div>
            <h1 className={styles.title}>Audit log</h1>
            <p className={styles.muted}>Every change made by the team, and account changes people make themselves. Newest first. Days are India time.</p>
          </div>
          <Button variant="secondary" loading={downloading} onClick={() => void download()}>
            Download
          </Button>
        </div>
        <div className={styles.filters} role="group" aria-label="Filters">
          <div className={styles.filter}>
            <label className={styles.filterLabel} htmlFor={ids.when}>
              When
            </label>
            <select
              id={ids.when}
              className={styles.filterControl}
              data-set={when ? true : undefined}
              value={when}
              onChange={(e) => setParams({ when: e.target.value, from: "", to: "" })}
            >
              {WHEN.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>
          {when === "custom" && (
            <>
              <div className={styles.filter}>
                <label className={styles.filterLabel} htmlFor={ids.from}>
                  From
                </label>
                <input
                  id={ids.from}
                  type="date"
                  className={styles.filterControl}
                  value={isDate(from) ? from : ""}
                  max={isDate(to) ? to : today}
                  onChange={(e) => setParams({ from: e.target.value })}
                />
              </div>
              <div className={styles.filter}>
                <label className={styles.filterLabel} htmlFor={ids.to}>
                  To
                </label>
                <input
                  id={ids.to}
                  type="date"
                  className={styles.filterControl}
                  value={isDate(to) ? to : ""}
                  min={isDate(from) ? from : undefined}
                  max={today}
                  onChange={(e) => setParams({ to: e.target.value })}
                />
              </div>
            </>
          )}
          {canSeePeople ? (
            <WhoFilter actor={actor} onChange={(id) => setParams({ actor: id })} />
          ) : (
            actor && (
              <Button variant="secondary" onClick={() => setParams({ actor: "" })} icon={<Icon name="close" size={16} />}>
                By {actor.slice(-6)}
              </Button>
            )
          )}
          <div className={styles.filter}>
            <label className={styles.filterLabel} htmlFor={ids.area}>
              Module
            </label>
            <select id={ids.area} className={styles.filterControl} data-set={area ? true : undefined} value={area} onChange={(e) => setParams({ module: e.target.value })}>
              <option value="">Any module</option>
              {Object.entries(AREA_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.filter}>
            <label className={styles.filterLabel} htmlFor={ids.action}>
              Action
            </label>
            <select
              id={ids.action}
              className={styles.filterControl}
              data-set={action ? true : undefined}
              value={action}
              onChange={(e) => setParams({ action: e.target.value })}
            >
              <option value="">Any action</option>
              {Object.entries(ACTIONS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {target && (
            <Button variant="secondary" onClick={() => setParams({ target: "" })} icon={<Icon name="close" size={16} />}>
              Only {target.slice(-6)}
            </Button>
          )}
          {filtered && (
            <button type="button" className={styles.clear} onClick={() => router.replace(pathname, { scroll: false })}>
              Clear filters
            </button>
          )}
        </div>
        <Log key={JSON.stringify(filter)} filter={filter} filtered={filtered} />
      </div>
    </Needs>
  );
}
