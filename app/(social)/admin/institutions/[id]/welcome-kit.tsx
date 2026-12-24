"use client";

import Link from "next/link";
import { useState } from "react";
import { useCan } from "@/components/admin/AdminFrame";
import { Fact, date, styles } from "@/components/admin/parts";
import { PhotoPicks, type Picked } from "@/components/institutions/fields";
import { WelcomeKitPreview } from "@/components/institutions/WelcomeKitPreview";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Input, Skeleton, Tag, useToast } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import {
  consoleWelcomeKit,
  KIT_STATUS,
  REEL_URL_MAX,
  sendWelcomeKit,
  setWelcomeAnnouncement,
  setWelcomePoster,
  setWelcomeReel,
  WELCOME_TEXT_MAX,
  WELCOME_TEXT_MIN,
  type WelcomeKit,
} from "@/lib/api/colleges";
import type { ConsoleInstitution } from "@/lib/api/institutions";

const POSTER_SIDE = 1440;

function Editor({ kit, onChanged }: { kit: WelcomeKit; onChanged: (kit: WelcomeKit) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [text, setText] = useState(kit.announcement);
  const [reel, setReel] = useState(kit.reelUrl ?? "");
  const [busy, setBusy] = useState<"text" | "poster" | "reel" | "send" | null>(null);
  const [poster, setPoster] = useState<Picked[]>(kit.poster ? [{ id: "kept", url: kit.poster.url }] : []);
  const textShort = text.trim().length < WELCOME_TEXT_MIN;
  const reelBad = reel.trim() !== "" && !/^https:\/\/\S+$/.test(reel.trim());

  const run = async (what: "text" | "poster" | "reel" | "send", call: () => Promise<WelcomeKit>, done: string) => {
    setBusy(what);
    try {
      onChanged(await call());
      toast(done, "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(null);
    }
  };

  const changePoster = (next: Picked[]) => {
    setPoster(next);
    const id = next[0]?.id ?? null;
    if (id === "kept") return;
    void run("poster", () => setWelcomePoster(kit.institutionId, id), id ? "Poster saved." : "Poster taken off.");
  };

  const canSend = kit.status === "draft" || kit.status === "changes";
  return (
    <>
      <div className={styles.reason}>
        <TextArea
          label="Welcome announcement"
          value={text}
          max={WELCOME_TEXT_MAX}
          error={textShort ? `At least ${WELCOME_TEXT_MIN} characters.` : undefined}
          onChange={setText}
        />
        <div className={styles.actions}>
          <span className={styles.muted}>Posted in the college community when its representatives approve the kit.</span>
          <Button
            variant="secondary"
            loading={busy === "text"}
            disabled={textShort || text.trim() === kit.announcement || busy !== null}
            onClick={() => void run("text", () => setWelcomeAnnouncement(kit.institutionId, text.trim()), "Announcement saved.")}
          >
            Save text
          </Button>
        </div>
      </div>

      <PhotoPicks label="Poster (optional)" photos={poster} max={1} side={POSTER_SIDE} hint="For the campus notice boards. Its representatives can download it." onChange={changePoster} />

      <div className={styles.reason}>
        <Input
          label="Reel link (optional)"
          value={reel}
          maxLength={REEL_URL_MAX}
          inputMode="url"
          autoCapitalize="none"
          placeholder="https://www.instagram.com/reel/…"
          error={reelBad ? "A link starting with https://." : undefined}
          onChange={(e) => setReel(e.target.value)}
        />
        <div className={styles.actions}>
          <Button
            variant="secondary"
            loading={busy === "reel"}
            disabled={reelBad || reel.trim() === (kit.reelUrl ?? "") || busy !== null}
            onClick={() => void run("reel", () => setWelcomeReel(kit.institutionId, reel.trim() || null), reel.trim() ? "Reel link saved." : "Reel link taken off.")}
          >
            Save link
          </Button>
        </div>
      </div>

      {canSend && (
        <div className={styles.actions}>
          <span className={styles.muted}>Its representatives are told, and approve it or ask for changes.</span>
          <Button loading={busy === "send"} disabled={busy !== null} onClick={() => void run("send", () => sendWelcomeKit(kit.institutionId), "Sent to the college.")}>
            {kit.status === "changes" ? "Send again" : "Send to the college"}
          </Button>
        </div>
      )}
    </>
  );
}

/** The college's welcome kit: a QR code to its community, a poster, a reel link and an announcement Ruxstar sends it. */
export function WelcomeKitSection({ i }: { i: ConsoleInstitution }) {
  const canManage = useCan("institutions.manage");
  const { data: kit, error, setData } = useLoad(() => consoleWelcomeKit(i.id), `${i.id}:${i.status}`);
  const missing = error instanceof ApiError && error.code === "NOT_FOUND";

  return (
    <section className={styles.group}>
      <h2 className={styles.subtitle}>Welcome kit</h2>
      {missing || (!kit && i.status !== "verified" && i.status !== "suspended") ? (
        <p className={styles.muted}>Ruxstar drafts one when it verifies the college.</p>
      ) : error && !kit ? (
        <p className={styles.muted}>{formError(error).message}</p>
      ) : !kit ? (
        <Skeleton height={160} radius={14} />
      ) : (
        <>
          <dl className={styles.facts}>
            <Fact label="Status" value={<Tag tone={KIT_STATUS[kit.status].tone}>{KIT_STATUS[kit.status].label}</Tag>} />
            {kit.sentAt && <Fact label="Sent" value={date(kit.sentAt)} />}
            {kit.decidedBy && kit.decidedAt && <Fact label={kit.status === "approved" ? "Approved by" : "Answered by"} value={`${kit.decidedBy.name}, ${date(kit.decidedAt)}`} />}
            {kit.postId && <Fact label="Welcome post" value={<Link href={`/p/${kit.postId}`}>See the post ›</Link>} />}
          </dl>
          {kit.status === "changes" && kit.note && <p className={styles.note} data-tone="danger">{`Changes they asked for: ${kit.note}`}</p>}
          <WelcomeKitPreview kit={kit} />
          {canManage && kit.status !== "approved" && <Editor key={kit.updatedAt} kit={kit} onChanged={setData} />}
        </>
      )}
    </section>
  );
}
