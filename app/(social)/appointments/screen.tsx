"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, ButtonLink, Icon, Segmented, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { MyTokens } from "@/components/appointments/TokenBox";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { formError } from "@/lib/api/account";
import { myAppointments, type Appointment, type ApptModule, type MyAppointmentsView } from "@/lib/api/appointments";
import { APPT_MODULES, APPT_STATUS, appointmentHref, whenText, WORDS } from "@/lib/appointments";
import social from "@/components/social/social.module.css";
import shop from "@/components/shop/shop.module.css";
import order from "@/components/shop/order.module.css";

const VIEWS = [
  { value: "current", label: "Upcoming" },
  { value: "past", label: "Past" },
] as const;
const MODULES = APPT_MODULES.map((m) => ({ value: m, label: WORDS[m].label }));

function AppointmentRow({ item }: { item: Appointment }) {
  const status = APPT_STATUS[item.status];
  return (
    <Link href={appointmentHref(item.module, item.id)} className={order.row}>
      <span className={order.rowIcon}>
        <Icon name={WORDS[item.module].icon} size={20} />
      </span>
      <span className={order.rowText}>
        <span className={order.rowTitle}>{item.place.name}</span>
        <span className={order.small}>{whenText(item.startAt, item.endAt)}</span>
        <span className={order.faint}>{[item.services.map((s) => s.name).join(", "), `with ${item.staff.name}`, `#${item.orderNo}`].join(" · ")}</span>
      </span>
      {item.status !== "confirmed" && <Tag tone={status.tone}>{status.label}</Tag>}
      <Icon name="chevron-right" size={18} />
    </Link>
  );
}

function Appointments({ module, view }: { module: ApptModule; view: MyAppointmentsView }) {
  const onSignedOut = useOnSignedOut();
  const words = WORDS[module];
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => myAppointments(module, view, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) {
    return (
      <div className={order.rows} aria-busy>
        <Skeleton height={84} radius={16} />
        <Skeleton height={84} radius={16} />
      </div>
    );
  }
  if (error && items.length === 0) {
    return (
      <div className={social.failed} role="alert">
        <p>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (items.length === 0) {
    return view === "current" ? (
      <Empty title="No appointments coming up">
        <p>{module === "clinic" ? "Book a doctor at a clinic near you, for yourself or someone in your family." : "Book a haircut, facial or spa at a salon near you."}</p>
        <ButtonLink href={`/discover?category=${module}`} variant="secondary">
          {`Find a ${words.place}`}
        </ButtonLink>
      </Empty>
    ) : (
      <Empty title="No past appointments">
        <p>Appointments that are over, and cancelled ones, show up here.</p>
      </Empty>
    );
  }
  return (
    <>
      <ul className={order.rows}>
        {items.map((item) => (
          <li key={item.id}>
            <AppointmentRow item={item} />
          </li>
        ))}
      </ul>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={84} radius={16} />}
    </>
  );
}

/** Your salon and clinic appointments: upcoming ones (and unpaid ones), then past and cancelled. Same as the app. */
export function MyAppointmentsScreen({ initialModule }: { initialModule: ApptModule }) {
  const [module, setModule] = useState(initialModule);
  const [view, setView] = useState<MyAppointmentsView>("current");
  return (
    <div className={order.page}>
      <div className={shop.headRow}>
        <h1 className={order.title}>Your appointments</h1>
        <div className={shop.headActions}>
          <ButtonLink href={`/discover?category=${module}`} variant="secondary" icon={<Icon name="search" size={16} />}>
            {`Find ${WORDS[module].places}`}
          </ButtonLink>
        </div>
      </div>
      <Segmented label="Kind of place" options={MODULES} value={module} onChange={setModule} />
      <Segmented label="Which appointments" options={VIEWS} value={view} onChange={setView} />
      {view === "current" && <MyTokens key={module} module={module} />}
      <Appointments key={`${module}|${view}`} module={module} view={view} />
    </div>
  );
}
