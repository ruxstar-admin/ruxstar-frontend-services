"use client";

import Link from "next/link";
import { useCallback, useEffect } from "react";
import { Empty } from "@/components/social/PostList";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Icon, type IconName } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { myPassport } from "@/lib/api/passport";
import { passportAccess, passportShare, type AccessLog } from "@/lib/api/passport-shares";
import { exact } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";

const ACTION: Record<AccessLog["action"], { text: string; icon: IconName }> = {
  view: { text: "opened the link", icon: "user" },
  view_file: { text: "viewed the file of", icon: "stack" },
  download_file: { text: "downloaded the file of", icon: "download" },
  denied_download: { text: "tried to download, and was refused, the file of", icon: "lock" },
};

/** "Chrome on Android", or null when the browser didn't say. */
function device(agent: string | null): string | null {
  if (!agent) return null;
  const browser = /Edg/.test(agent) ? "Edge" : /Firefox/.test(agent) ? "Firefox" : /Chrome|CriOS/.test(agent) ? "Chrome" : /Safari/.test(agent) ? "Safari" : null;
  const system = /Android/.test(agent) ? "Android" : /iPhone|iPad/.test(agent) ? "iPhone or iPad" : /Windows/.test(agent) ? "Windows" : /Mac OS/.test(agent) ? "Mac" : /Linux/.test(agent) ? "Linux" : null;
  return browser && system ? `${browser} on ${system}` : (browser ?? system);
}

/** Who opened your temporary links, what they looked at and when. */
export function AccessScreen({ share }: { share?: string }) {
  const me = useMe();
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => passportAccess(share, cursor), [share]);
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages(load);
  // Names for the items; the history reads fine without them.
  const { data: passport } = useLoad(myPassport, "passport");
  const { data: one } = useLoad(async () => (share ? passportShare(share) : null), share ?? "");
  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  const titleOf = (log: AccessLog) => {
    const found =
      passport && (passport.verifiedRecords.find((r) => r.id === log.itemId) ?? Object.values(passport.sections).flat().find((e) => e.id === log.itemId));
    return found?.title ?? "an item";
  };

  return (
    <div className={vendor.page}>
      <Back href={share ? "/passport/shares" : me ? `/u/${me.username ?? me.id}#passport` : "/feed"}>{share ? "Temporary links" : "Passport"}</Back>
      <h1 className={vendor.title}>Access history</h1>
      <p className={vendor.muted}>
        {share ? (
          <>
            {`Who opened ${one?.label ? `“${one.label}”` : "this link"}. `}
            <Link href="/passport/access">See every link</Link>
          </>
        ) : (
          "Who opened your temporary QR codes and links. Views of your public profile aren't listed."
        )}
      </p>
      {loading ? (
        <Loading rows={3} />
      ) : error && items.length === 0 ? (
        <Failed error={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <Empty title="No one has looked yet">
          <p>When someone opens a temporary link of yours, it shows up here.</p>
        </Empty>
      ) : (
        <ul className={vendor.rows}>
          {items.map((log) => (
            <li key={log.id} className={vendor.row}>
              <Icon name={ACTION[log.action].icon} size={20} />
              <span className={vendor.rowText}>
                <span>{`${log.viewerName ?? "Someone not signed in"} ${ACTION[log.action].text}${log.action === "view" ? "" : ` ${titleOf(log)}`}`}</span>
                <span className={vendor.muted}>{[exact(log.at), device(log.userAgent)].filter(Boolean).join(" · ")}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <div>
          <Button variant="secondary" loading={loadingMore} onClick={more}>
            Show more
          </Button>
        </div>
      )}
    </div>
  );
}
