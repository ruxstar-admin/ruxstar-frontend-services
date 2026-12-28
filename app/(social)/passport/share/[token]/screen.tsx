"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CertificateCard } from "@/components/certificates/CertificateCard";
import { EntryDetails, SourceTag } from "@/components/passport/views";
import { Avatar } from "@/components/profile/Avatar";
import { PrivateFile, RecordPrivate } from "@/components/records/RecordDetails";
import { Empty } from "@/components/social/PostList";
import { Button, Icon, Tag } from "@/components/ui";
import { Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { ApiError } from "@/lib/api/client";
import { openSharedPassport, sharedFile, type SharedView } from "@/lib/api/passport-shares";
import { SECTION } from "@/lib/passport";
import { kindLabel } from "@/lib/records";
import { exact } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/passport/passport.module.css";

/** The longest a browser timer can wait. */
const TIMER_MAX = 2 ** 31 - 1;

/** Why a link doesn't open. The API tells the cases apart only in its message. */
function closed(error: unknown): { title: string; line: string } | null {
  if (!(error instanceof ApiError)) return null;
  if (error.status === 404 || error.status === 400) return { title: "This link isn't valid", line: "Check that you have the whole link, or ask for a new one." };
  if (error.status !== 403) return null;
  if (/revoked/i.test(error.message)) return { title: "Access was revoked", line: "The owner stopped sharing this. Ask them for a new link if you still need it." };
  if (/not active yet/i.test(error.message)) return { title: "Not open yet", line: "The owner set this link to start later. Try again then." };
  return { title: "This link has expired", line: "It worked for a limited time. Ask the owner for a new one." };
}

const xml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The watermark as a repeating picture. */
function watermarkImage(text: string): string {
  const width = Math.max(320, text.length * 8 + 60);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="190"><text x="50%" y="50%" text-anchor="middle" transform="rotate(-18 ${width / 2} 95)" font-family="sans-serif" font-size="13" font-weight="600" fill="#fff" fill-opacity="0.09">${xml(text)}</text></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function View({ token, view }: { token: string; view: SharedView }) {
  const { share, owner, entries, records, watermark } = view;
  const viewOnly = !share.allowDownload;
  const file = (kind: "entries" | "records", id: string) => ({
    load: () => sharedFile(token, kind, id, false),
    ...(viewOnly ? {} : { save: () => sharedFile(token, kind, id, true) }),
    note: viewOnly ? "View only" : "You can download it",
    watermark: watermark.text,
  });

  return (
    <div className={styles.shared}>
      <div className={vendor.row}>
        <Avatar name={owner.name} url={owner.avatarUrl} size={56} />
        <span className={vendor.rowText}>
          <h1 className={vendor.title}>{owner.name}</h1>
          <span className={vendor.muted}>
            {share.label ?? "Shared from their Ruxstar Passport"}
            {owner.username && (
              <>
                {" · "}
                <Link href={`/u/${owner.username}`}>{`@${owner.username}`}</Link>
              </>
            )}
          </span>
        </span>
      </div>
      <p className={vendor.note}>
        <Icon name="clock" size={18} />
        <span>{`${viewOnly ? "View only" : "Downloads allowed"}, until ${exact(share.endsAt)}. ${owner.name} can see that you opened it.`}</span>
      </p>
      {entries.length + records.length === 0 && (
        <Empty title="Nothing here any more">
          <p>The owner removed the items this link showed.</p>
        </Empty>
      )}
      {records.map((r) => (
        <article key={r.id} className={styles.sharedItem} aria-label={r.title}>
          <div className={styles.marks}>
            <SourceTag verified />
            <Tag>{kindLabel(r.kind)}</Tag>
            {r.status === "revoked" && <Tag tone="danger">Revoked</Tag>}
            {r.version > 1 && <Tag>{`Version ${r.version}`}</Tag>}
          </div>
          {r.status === "revoked" && (
            <p className={vendor.error}>{`${r.college.name} took this back${r.revokedAt ? ` on ${exact(r.revokedAt)}` : ""}. It no longer counts.`}</p>
          )}
          {/* On a view-only link the picture has no link to its file. */}
          <CertificateCard c={viewOnly ? { ...r, file: null } : r} />
          {viewOnly && r.file && (
            <img
              className={styles.sharedPicture}
              src={r.file.url}
              alt={`Picture of ${r.title}`}
              width={r.file.width}
              height={r.file.height}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
            />
          )}
          <RecordPrivate record={r} />
          {r.pdf && <PrivateFile file={r.pdf} {...file("records", r.id)} />}
        </article>
      ))}
      {entries.map((e) => (
        <article key={e.id} className={styles.sharedItem} aria-label={e.title}>
          <span className={styles.overline}>{SECTION[e.section].label}</span>
          <EntryDetails entry={e}>{e.attachment && <PrivateFile file={e.attachment} {...file("entries", e.id)} />}</EntryDetails>
        </article>
      ))}
      <p className={vendor.faint}>{watermark.screenshotNotice}</p>
      <div className={styles.watermark} style={{ backgroundImage: watermarkImage(watermark.text) }} aria-hidden />
    </div>
  );
}

/** Items someone shared for a while. The server checks the link again on every load and every file. */
export function SharedScreen({ token }: { token: string }) {
  const { data, error, reload, setData } = useLoad(() => openSharedPassport(token), token);

  // What's on screen goes when its time is up.
  const endsAt = data?.share.endsAt;
  useEffect(() => {
    if (!endsAt) return;
    const wait = new Date(endsAt).getTime() - Date.now();
    if (wait > TIMER_MAX) return;
    const timer = setTimeout(() => {
      setData(null);
      reload();
    }, Math.max(0, wait) + 1000);
    return () => clearTimeout(timer);
  }, [endsAt, reload, setData]);

  const why = closed(error);
  if (why) {
    return (
      <Empty title={why.title}>
        <p>{why.line}</p>
        <Button variant="secondary" onClick={reload}>
          Check again
        </Button>
      </Empty>
    );
  }
  if (data) return <View token={token} view={data} />;
  return error ? <Failed error={error} onRetry={reload} /> : <Loading rows={2} />;
}
