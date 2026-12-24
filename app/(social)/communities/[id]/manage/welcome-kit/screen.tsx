"use client";

import Link from "next/link";
import { useState } from "react";
import { Managed } from "@/components/institutions/manage";
import { WelcomeKitPreview } from "@/components/institutions/WelcomeKitPreview";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Tag, useToast } from "@/components/ui";
import { Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { approveWelcomeKit, askWelcomeChanges, CHANGES_NOTE_MAX, collegeWelcomeKit, KIT_STATUS, type WelcomeKit } from "@/lib/api/colleges";
import type { Institution } from "@/lib/api/institutions";
import { ago, exact } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";

function Answer({ kit, onChanged }: { kit: WelcomeKit; onChanged: (kit: WelcomeKit) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"approve" | "changes" | null>(null);

  const run = async (kind: "approve" | "changes") => {
    setBusy(kind);
    try {
      onChanged(kind === "approve" ? await approveWelcomeKit(kit.institutionId) : await askWelcomeChanges(kit.institutionId, note.trim()));
      setAsking(false);
      toast(kind === "approve" ? "Approved. The welcome announcement is posted in the college community." : "Sent. Ruxstar will make the changes and send it again.", "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(null);
    }
  };

  if (asking) {
    return (
      <div className={vendor.form}>
        <TextArea label="What should change?" value={note} max={CHANGES_NOTE_MAX} placeholder="For example: use our full name, and mention the fest." onChange={setNote} />
        <div className={vendor.actions}>
          <Button loading={busy === "changes"} disabled={note.trim().length < 3} onClick={() => void run("changes")}>
            Ask for changes
          </Button>
          <Button variant="ghost" disabled={busy !== null} onClick={() => setAsking(false)}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className={vendor.actions}>
      <Button loading={busy === "approve"} disabled={busy !== null} onClick={() => void run("approve")}>
        Approve and post
      </Button>
      <Button variant="secondary" disabled={busy !== null} onClick={() => setAsking(true)}>
        Ask for changes
      </Button>
    </div>
  );
}

function Kit({ institution }: { institution: Institution }) {
  const { data: kit, error, setData } = useLoad(() => collegeWelcomeKit(institution.id), institution.id);
  if (error && !kit) {
    return (
      <p className={vendor.muted}>
        {error instanceof ApiError && error.code === "NOT_FOUND" ? "Ruxstar is still preparing it. You'll hear once it's ready to review." : formError(error).message}
      </p>
    );
  }
  if (!kit) return <Loading rows={2} />;
  const status = KIT_STATUS[kit.status];
  return (
    <>
      <div className={vendor.row}>
        <span className={vendor.rowText}>
          <span className={vendor.rowTitle}>{kit.status === "ready" ? "Ready for you to review" : status.label}</span>
          {kit.sentAt && (
            <span className={vendor.muted} title={exact(kit.sentAt)}>
              {`Sent ${ago(kit.sentAt)}`}
            </span>
          )}
        </span>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>
      {kit.status === "changes" && kit.note && <p className={vendor.faint}>{`You asked: ${kit.note} Ruxstar will send it again.`}</p>}
      {kit.status === "approved" && kit.postId && (
        <p>
          The welcome announcement is posted. <Link href={`/p/${kit.postId}`}>See it</Link>
        </p>
      )}
      <div className={`${vendor.card} ${vendor.form}`}>
        <WelcomeKitPreview kit={kit} />
      </div>
      <p className={vendor.faint}>Print the QR code for notice boards and classrooms: it opens the college community, where students ask to join.</p>
      {kit.status === "ready" && <Answer kit={kit} onChanged={setData} />}
    </>
  );
}

/** Ruxstar's welcome kit for the college: review it, download the QR code and poster, and approve it or ask for changes. */
export function WelcomeKitScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <h1 className={vendor.title}>Welcome kit</h1>
          <Kit institution={i} />
        </>
      )}
    </Managed>
  );
}
