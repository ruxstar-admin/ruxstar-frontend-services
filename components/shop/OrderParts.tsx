import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/profile/Avatar";
import { Icon, Tag } from "@/components/ui";
import { ago, exact } from "@/lib/time";
import {
  DELIVERY_STATUS_LABEL,
  fileLine,
  priceLines,
  PROBLEM_LABEL,
  PROBLEM_PHOTOS_MAX,
  progressOf,
  resolutionLine,
  statusLabel,
  STATUS_TONE,
  tripActive,
  vehicleLine,
  type Order,
  type OrderDelivery,
  type OrderProblem,
  type OrderStatus,
  type PrintFile,
  type Quote,
} from "@/lib/api/orders";
import { money } from "@/lib/api/shops";
import events from "@/components/events/events.module.css";
import { printLines } from "@/lib/print-design";
import { dueText, failedText } from "@/lib/sending";
import styles from "./order.module.css";

type Line = { label: string; amount: number; negative?: boolean; text?: string };

/** The itemised price and total, then any lines after it, like the shop's commission. */
export function PriceList({
  price,
  pricing,
  after = [],
}: {
  price: Pick<Quote, "units" | "unitPrice" | "extrasPerUnit" | "extras" | "parts" | "platformFee" | "discount" | "coupon" | "delivery" | "deliveryKm" | "total"> & { deliveryKnown?: boolean };
  pricing: "per_unit" | "per_page";
  after?: Line[];
}) {
  return (
    <dl className={styles.prices}>
      {priceLines(price, pricing).map((l) => (
        <div key={l.label} className={styles.priceRow}>
          <dt>{l.label}</dt>
          <dd>{l.text ?? `${l.negative ? "−" : ""}${money(l.amount)}`}</dd>
        </div>
      ))}
      <div className={`${styles.priceRow} ${styles.total}`}>
        <dt>{price.deliveryKnown === false ? "Estimated total" : "Total"}</dt>
        <dd>{money(price.total)}</dd>
      </div>
      {after.map((l) => (
        <div key={l.label} className={styles.priceRow}>
          <dt>{l.label}</dt>
          <dd>{`${l.negative ? "−" : ""}${money(l.amount)}`}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FileItem({
  file,
  onOpen,
  onDownload,
  downloading,
  action,
}: {
  file: PrintFile;
  onOpen?: () => void;
  onDownload?: () => void;
  downloading?: boolean;
  action?: ReactNode;
}) {
  const body = (
    <>
      <Icon name={file.contentType === "application/pdf" ? "book" : "image"} size={20} />
      <span className={styles.fileText}>
        <span className={styles.fileName}>{file.name}</span>
        <span className={styles.faint}>{fileLine(file)}</span>
        {printLines(file).map((line) => (
          <span key={line} className={styles.faint}>
            {line}
          </span>
        ))}
      </span>
    </>
  );
  if (onOpen && onDownload) {
    return (
      <div className={styles.file}>
        <button type="button" className={styles.fileView} onClick={onOpen} aria-label={`View ${file.name}`}>
          {body}
        </button>
        <button type="button" className={styles.fileDownload} onClick={onDownload} disabled={downloading} aria-busy={downloading}>
          <Icon name="download" size={16} />
          {downloading ? "Downloading…" : "Download"}
        </button>
      </div>
    );
  }
  if (onOpen) {
    return (
      <button type="button" className={styles.file} onClick={onOpen}>
        {body}
        <Icon name="arrow-right" size={18} />
      </button>
    );
  }
  return (
    <div className={styles.file}>
      {body}
      {action}
    </div>
  );
}

export function Progress({ order }: { order: Pick<Order, "status" | "timeline"> }) {
  return (
    <ol className={styles.progress}>
      {progressOf(order).map((step) => (
        <li key={step.status} data-done={step.at ? true : undefined}>
          <span className={styles.dotMark}>{step.at && <Icon name="check" size={12} />}</span>
          <span className={styles.stepLabel}>{step.label}</span>
          {step.at && (
            <time className={styles.faint} dateTime={step.at} title={exact(step.at)}>
              {ago(step.at)}
            </time>
          )}
        </li>
      ))}
    </ol>
  );
}

/** A reported problem: what went wrong, the photos, and what Ruxstar decided. Photos are added by picking a file while it is open. */
export function ProblemCard({ problem, forShop = false, onAddPhoto, adding }: { problem: OrderProblem; forShop?: boolean; onAddPhoto?: (file: File) => void; adding?: boolean }) {
  const open = problem.status === "open";
  const room = open && problem.photos.length < PROBLEM_PHOTOS_MAX && !!onAddPhoto;
  return (
    <div className={styles.problem}>
      <div className={styles.problemHead}>
        <strong>{PROBLEM_LABEL[problem.kind]}</strong>
        <Tag tone={open ? "warning" : "success"}>{open ? "With Ruxstar" : "Settled"}</Tag>
      </div>
      <time className={styles.faint} dateTime={problem.reportedAt} title={exact(problem.reportedAt)}>
        {`Reported ${ago(problem.reportedAt)}`}
      </time>
      <p>{problem.note}</p>
      {(problem.photos.length > 0 || room) && (
        <div className={styles.photos}>
          {problem.photos.map((photo, i) => (
            <a key={photo.id} href={photo.url} target="_blank" rel="noreferrer" className={styles.photo}>
              <img src={photo.url} alt={`Photo ${i + 1}`} />
            </a>
          ))}
          {room && (
            <label className={styles.addPhoto} data-busy={adding ? true : undefined}>
              <Icon name="camera" size={20} />
              <span className={styles.faint}>{adding ? "Adding…" : "Add photo"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={adding}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) onAddPhoto(file);
                }}
              />
            </label>
          )}
        </div>
      )}
      <p className={open ? styles.small : undefined}>{resolutionLine(problem, forShop)}</p>
    </div>
  );
}

/** Who is bringing the order: the rider's name, photo and vehicle, Call, and for the customer the code to give at the door. Same as the app. */
export function RiderCard({ delivery, code, note }: { delivery: OrderDelivery; code?: string | null; note?: string }) {
  const { rider } = delivery;
  const live = tripActive(delivery);
  return (
    <div className={styles.rider}>
      <div className={styles.riderHead} data-live={live || undefined}>
        <Icon name="bicycle" size={20} />
        <strong className={styles.riderStatus}>{DELIVERY_STATUS_LABEL[delivery.status]}</strong>
        <span className={styles.faint}>{delivery.carrier === "partner" ? "Ruxstar partner" : "Shop team"}</span>
      </div>
      {note && <p className={styles.small}>{note}</p>}
      {rider && (
        <div className={styles.riderPerson}>
          <Avatar name={rider.name} url={rider.avatarUrl} size={44} />
          <span className={styles.fileText}>
            <strong>{rider.name}</strong>
            <span className={styles.small}>{vehicleLine(rider.vehicle)}</span>
          </span>
          {live && (
            <a href={`tel:${rider.phone}`} className={styles.call} aria-label={`Call ${rider.name}`}>
              <Icon name="phone" size={20} />
            </a>
          )}
        </div>
      )}
      {code && live && (
        <div className={styles.dropCode}>
          <span className={styles.small}>Give this code to the rider at the door</span>
          <span className={styles.digits} aria-label={`Delivery code ${code.split("").join(" ")}`}>
            {code}
          </span>
        </div>
      )}
    </div>
  );
}

/** The courier company bringing the order, with its tracking number and link. Same as the app. */
export function CourierCard({ courier, delivered }: { courier: NonNullable<Order["courier"]>; delivered: boolean }) {
  return (
    <div className={styles.rider}>
      <div className={styles.riderHead} data-live={!delivered || undefined}>
        <Icon name="bicycle" size={20} />
        <strong className={styles.riderStatus}>{delivered ? "Delivered by courier" : "On the way by courier"}</strong>
        <span className={styles.faint}>{courier.name}</span>
      </div>
      {!delivered && failedText(courier.failed) && <p className={styles.small}>{failedText(courier.failed)}</p>}
      {!delivered && dueText(courier.due) && <p className={styles.small}>{dueText(courier.due)}</p>}
      <p className={styles.small}>{`Tracking number: ${courier.reference}`}</p>
      {courier.trackingUrl && !delivered && (
        <a href={courier.trackingUrl} target="_blank" rel="noopener noreferrer" className={events.textLink}>
          Track the parcel
        </a>
      )}
    </div>
  );
}

export function OrderRow({
  href,
  order,
  subtitle,
  amount,
  labels,
}: {
  href: string;
  order: Pick<Order, "orderNo" | "productLabel" | "status" | "createdAt"> & { method?: Order["method"] };
  subtitle: string;
  /** Left out when null, as for someone on a team who can't see the shop's earnings. */
  amount: number | null;
  labels: Record<OrderStatus, string>;
}) {
  return (
    <li>
      <Link href={href} className={styles.row}>
        <span className={styles.rowIcon}>
          <Icon name="print" size={20} />
        </span>
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>{`${order.productLabel} · #${order.orderNo}`}</span>
          <span className={styles.faint}>{`${subtitle} · ${ago(order.createdAt)}`}</span>
        </span>
        <span className={styles.rowEnd}>
          {amount !== null && <strong>{money(amount)}</strong>}
          <Tag tone={STATUS_TONE[order.status]}>{statusLabel(order, labels)}</Tag>
        </span>
      </Link>
    </li>
  );
}
