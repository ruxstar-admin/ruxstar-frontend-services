"use client";

import { useRef, useState } from "react";
import { useOnSignedOut } from "@/components/social/session";
import { useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { askApproval, type ApprovalAsk } from "@/lib/api/admin";
import { newIdempotencyKey } from "@/lib/api/client";
import { ReasonForm } from "./parts";

export const SENT = "Sent for approval. Nothing changes until a second person approves it.";

/** For a save that staff can't make alone. `needed` tells such an error apart; `panel` then asks why and sends it on. */
export function useSecondPerson(onSent?: () => void) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [ask, setAsk] = useState<Omit<Extract<ApprovalAsk, { change: unknown }>, "reason"> | null>(null);
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());

  async function send(reason: string, what = ask) {
    setBusy(true);
    try {
      await askApproval({ ...what, reason } as ApprovalAsk, key.current);
      setAsk(null);
      toast(SENT, "success");
      onSent?.();
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      key.current = newIdempotencyKey();
      setBusy(false);
    }
  }

  return {
    /** With `reason` already given, it is sent on without asking again. */
    needed(err: unknown, change: NonNullable<typeof ask>, reason?: string): boolean {
      if (formError(err).code !== "APPROVAL_NEEDED") return false;
      setAsk(change);
      if (reason) void send(reason, change);
      return true;
    },
    panel: ask && (
      <ReasonForm
        prompt="A second person has to approve this. Why is it needed?"
        placeholder="They will read this before they decide."
        confirm="Send for approval"
        busy={busy}
        onCancel={() => setAsk(null)}
        onSubmit={(reason) => void send(reason)}
      />
    ),
  };
}
