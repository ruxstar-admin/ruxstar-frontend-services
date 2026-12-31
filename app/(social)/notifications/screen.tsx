"use client";

import Link from "next/link";
import { DesignAnswer } from "@/components/shop/DesignCheck";
import { useEffect, useRef } from "react";
import { Button, Icon, type IconName } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { formError } from "@/lib/api/account";
import { markRead, notifications, type Notification } from "@/lib/api/social";
import { contactSupport } from "@/lib/support";
import { ago, exact } from "@/lib/time";
import styles from "@/components/social/social.module.css";

const ICONS: Record<Notification["type"], IconName> = {
  "post.like": "heart",
  "post.comment": "comment",
  "post.removed": "flag",
  "post.mention": "at",
  "report.resolved": "shield",
  "kyc.approved": "verified",
  "kyc.rejected": "alert",
  "business.suspended": "alert",
  "business.restored": "store",
  "business.updated": "store",
  "console.late": "clock",
  "order.placed": "print",
  "order.updated": "print",
  "order.design": "image",
  "user.followed": "user",
  "payout.updated": "wallet",
  "team.invited": "users",
  "team.joined": "users",
  "team.ended": "users",
  "review.posted": "star",
  "review.replied": "reply",
  "review.removed": "flag",
  "delivery.offer": "bicycle",
  "delivery.updated": "bicycle",
  "support.replied": "chat",
  "support.resolved": "check",
  "kyc.reopened": "shield",
  "event.ticket": "ticket",
  "event.updated": "ticket",
  "coaching.enrolled": "book",
  "coaching.updated": "book",
  "turf.booked": "ball",
  "turf.updated": "ball",
  "stays.reserved": "bed",
  "stays.updated": "bed",
  "shop.ordered": "bag",
  "shop.updated": "bag",
  "invoice.issued": "receipt",
  "gigs.ordered": "briefcase",
  "gigs.updated": "briefcase",
  "appointment.booked": "calendar",
  "appointment.updated": "calendar",
  "hall.booked": "hall",
  "hall.updated": "hall",
  "hall.visit": "hall",
  "institution.verified": "verified",
  "institution.rejected": "alert",
  "institution.rep_verified": "verified",
  "institution.rep_rejected": "alert",
  "institution.student_request": "users",
  "institution.student_approved": "verified",
  "institution.student_rejected": "alert",
  "institution.suspended": "alert",
  "institution.restored": "school",
  "institution.rep_revoked": "alert",
  "institution.paid_out": "wallet",
  "institution.ambassador_applied": "users",
  "institution.ambassador_approved": "verified",
  "institution.ambassador_rejected": "alert",
  "institution.ambassador_removed": "alert",
  "institution.welcome_kit_ready": "school",
  "institution.welcome_kit_changes": "edit",
  "institution.certificate_issued": "verified",
  "institution.certificate_corrected": "edit",
  "institution.certificate_revoked": "alert",
  "institution.student_correction_requested": "edit",
  "institution.student_graduated": "school",
  "institution.course_end_extended": "calendar",
  "institution.link_expired": "clock",
  "community.announcement": "bell",
  "community.club_proposal": "users",
  "community.club_approved": "verified",
  "community.club_rejected": "alert",
  "community.club_head": "users",
  "gym.joined": "dumbbell",
  "gym.reminder": "dumbbell",
  "gym.updated": "dumbbell",
  "grocery.ordered": "bag",
  "grocery.updated": "bag",
};

/** About your own place in a college, which you manage in your Passport. */
const YOUR_COLLEGE: Notification["type"][] = [
  "institution.student_correction_requested",
  "institution.student_graduated",
  "institution.course_end_extended",
  "institution.link_expired",
];

/** The queue a late case waits in. */
const LATE_CASE: Record<string, string> = {
  kyc: "/admin/kyc",
  kyc_delivery: "/admin/kyc?track=delivery",
  post: "/admin/reports",
  person: "/admin/reports?subject=people",
  review: "/admin/reports?subject=reviews",
  objection: "/admin/objections",
};

/** Where a notification opens on the website, or null for screens that only exist in the app. */
export function hrefOf({ type, link }: { type: string; link: { screen: string; id: string } }): string | null {
  if ((YOUR_COLLEGE as string[]).includes(type)) return "/passport/institutions";
  switch (link.screen as string) {
    case "invoice":
      return `/invoices/${link.id}`;
    case "post":
      return `/p/${link.id}`;
    case "verification":
      return link.id === "delivery" ? "/verify/delivery" : "/verify";
    case "delivery_job":
    case "delivery_earnings":
      return "/verify/delivery";
    case "business":
      return `/vendor/businesses/${link.id}`;
    case "order":
      return `/orders/${link.id}`;
    case "shop_order":
      return `/vendor/orders/${link.id}`;
    case "profile":
      return `/u/${link.id}`;
    case "payments":
      return "/vendor/payments";
    case "work":
      return `/work/${link.id}`;
    case "team":
      return `/vendor/businesses/${link.id}/team`;
    case "work_order":
      return `/work/order/${link.id}`;
    case "reviews":
      return `/vendor/businesses/${link.id}/reviews`;
    case "work_reviews":
      return `/work/${link.id}/reviews`;
    case "support":
      return `/support/${link.id}`;
    case "event":
      return `/events/${link.id}`;
    case "event_order":
      return `/tickets/${link.id}`;
    case "vendor_event":
      return `/vendor/events/${link.id}`;
    case "coaching_course":
      return `/courses/${link.id}`;
    case "coaching_order":
      return `/classes/${link.id}`;
    case "vendor_course":
      return `/vendor/courses/${link.id}`;
    case "turf_ground":
      return `/grounds/${link.id}`;
    case "turf_order":
      return `/bookings/${link.id}`;
    case "vendor_ground":
      return `/board/${link.id}`;
    case "stay_property":
      return `/stays/${link.id}`;
    case "stay_order":
      return `/reservations/${link.id}`;
    case "vendor_property":
      return `/beds/${link.id}`;
    case "store":
      return `/shops/${link.id}`;
    case "store_product":
      return `/products/${link.id}`;
    case "store_order":
      return `/orders/shop/${link.id}`;
    case "vendor_store_order":
      return `/store/orders/${link.id}`;
    case "gig":
      return `/gigs/${link.id}`;
    case "gig_order":
      return `/orders/freelance/${link.id}`;
    case "vendor_gig_order":
      return `/freelance/orders/${link.id}`;
    case "freelance":
      return "/freelance";
    case "freelance_payments":
      return "/freelance/payments";
    case "salon":
      return `/salons/${link.id}`;
    case "clinic":
      return `/clinics/${link.id}`;
    case "salon_order":
      return `/appointments/salon/${link.id}`;
    case "clinic_order":
      return `/appointments/clinic/${link.id}`;
    case "vendor_salon":
      return `/desk/salon/${link.id}`;
    case "vendor_clinic":
      return `/desk/clinic/${link.id}`;
    case "halls":
      return `/halls/${link.id}`;
    case "hall_order":
      return `/hall-bookings/${link.id}`;
    case "vendor_halls":
      return `/desk/halls/${link.id}`;
    case "gym":
      return `/gyms/${link.id}`;
    case "gym_order":
      return `/gym-memberships/${link.id}`;
    case "vendor_gym":
      return `/desk/gym/${link.id}`;
    case "grocery":
      return `/grocery/${link.id}`;
    case "grocery_product":
      return `/grocery/products/${link.id}`;
    case "grocery_order":
      return `/orders/grocery/${link.id}`;
    case "vendor_grocery_order":
      return `/desk/grocery/orders/${link.id}`;
    case "institution":
      return `/institutions/${link.id}`;
    case "institution_requests":
      return `/institutions/${link.id}/manage/requests`;
    case "institution_ambassadors":
      return `/institutions/${link.id}/manage/ambassadors`;
    case "institution_welcome_kit":
      return `/institutions/${link.id}/manage/welcome-kit`;
    case "console_ticket":
      return `/admin/support/${link.id}`;
    case "console_case":
      return LATE_CASE[link.id] ?? "/admin";
    case "appeal":
      return contactSupport("safety", { type: "post", id: link.id, label: "your post Ruxstar removed" });
    case "console_institution":
      return `/admin/institutions/${link.id}`;
    case "certificates":
      return link.id ? `/passport/records/${link.id}` : "/account#certificates";
    case "community":
      return `/communities/${link.id}`;
    case "club_proposals":
      // The student whose proposal was turned down sees it on the Clubs tab; representatives answer proposals in Manage.
      return type === "community.club_rejected" ? `/communities/${link.id}/clubs` : `/communities/${link.id}/manage/club-proposals`;
    default:
      return null;
  }
}

/** Likes and comments on your posts, posts the Ruxstar team removed, verification decisions and holds on your businesses. Opening the page marks them read; the dots stay for this visit. */
export function NotificationsScreen() {
  const onSignedOut = useOnSignedOut();
  const pages = usePages(notifications);
  const { items, loading, loadingMore, hasMore, error, more, reload } = pages;
  const sentinel = useNearEnd(more, hasMore && !error);
  const marked = useRef(false);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  useEffect(() => {
    if (loading || error || marked.current || !items.some((n) => !n.read)) return;
    marked.current = true;
    markRead().catch(() => undefined);
  }, [loading, error, items]);

  return (
    <div className={styles.column}>
      <div className={styles.headRow}>
        <h1 className={styles.title}>Notifications</h1>
      </div>
      {loading ? (
        <SkeletonRows />
      ) : error && items.length === 0 ? (
        <div className={styles.failed} role="alert">
          <p>{formError(error).message}</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <Empty title="You are all caught up">
          <p>Likes, comments, mentions and news about your orders show up here.</p>
        </Empty>
      ) : (
        <ul className={styles.rows}>
          {items.map((n) => {
            const href = hrefOf(n);
            const row = (
              <>
                <span className={styles.rowIcon}>
                  <Icon name={ICONS[n.type] ?? "bell"} filled={n.type === "post.like"} size={20} />
                </span>
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>{n.title}</span>
                  <span className={styles.rowBody}>{n.body}</span>
                </span>
                <time className={styles.rowTime} dateTime={n.createdAt} title={exact(n.createdAt)}>
                  {ago(n.createdAt)}
                </time>
                {!n.read && <span className={styles.dot} aria-label="Unread" />}
              </>
            );
            return (
              <li key={n.id}>
                {href ? (
                  <Link href={href} className={styles.row}>
                    {row}
                  </Link>
                ) : (
                  <div className={styles.row}>{row}</div>
                )}
                {n.design && <DesignAnswer orderId={n.design.orderId} picture={{ id: n.design.pictureId, url: n.design.url }} answerBy={n.design.answerBy} onAnswered={reload} />}
              </li>
            );
          })}
          {hasMore && <li ref={sentinel} className={styles.sentinel} aria-hidden />}
          {loadingMore && <SkeletonRows count={1} />}
        </ul>
      )}
    </div>
  );
}

export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div aria-busy>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.skelRow}>
          <span className={styles.skelCircle} />
          <span className={styles.skelLines}>
            <span className={styles.skelLine} style={{ width: "40%" }} />
            <span className={styles.skelLine} style={{ width: "70%" }} />
          </span>
        </div>
      ))}
    </div>
  );
}
