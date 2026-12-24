"use client";

import { useCallback, useEffect, useState } from "react";
import { MemberPicker, type Picked } from "@/components/communities/MemberPicker";
import { ProposalCard } from "@/components/communities/proposals";
import { Managed, NotVerifiedNote } from "@/components/institutions/manage";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Segmented, useToast } from "@/components/ui";
import { Failed, Loading, TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { approveClubProposal, clubProposals, rejectClubProposal, type ClubProposal, type ProposalStatus } from "@/lib/api/communities";
import type { Institution } from "@/lib/api/institutions";
import { REASON_MAX } from "@/lib/institutions";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

type Filter = ProposalStatus | "all";
const FILTERS = [
  { value: "pending", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Turned down" },
  { value: "all", label: "All" },
] as const;

function Answer({
  communityId,
  proposal: p,
  open,
  onDone,
}: {
  communityId: string;
  proposal: ClubProposal;
  open: boolean;
  onDone: (p: ClubProposal, message: string) => void;
}) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [mode, setMode] = useState<"idle" | "head" | "reject">("idle");
  const [head, setHead] = useState<Picked[]>([]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const chosen = head[0];

  const run = async (kind: "approve" | "reject") => {
    setBusy(kind);
    try {
      if (kind === "approve") {
        const done = await approveClubProposal(communityId, p.id, chosen && chosen.id !== p.proposer.id ? chosen.id : undefined);
        onDone(done, `${done.club?.name ?? p.name} is open, run by ${done.head?.name ?? p.proposer.name}. ${p.proposer.name} was told.`);
      } else {
        onDone(await rejectClubProposal(communityId, p.id, reason.trim() || undefined), `Turned down. ${p.proposer.name} was told.`);
      }
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(null);
    }
  };

  if (mode === "reject") {
    return (
      <div className={vendor.form}>
        <TextArea label="Why? (optional, they see it)" value={reason} max={REASON_MAX} placeholder="For example: a club like this already exists." onChange={setReason} />
        <div className={vendor.actions}>
          <Button variant="danger" loading={busy === "reject"} onClick={() => void run("reject")}>
            Turn down
          </Button>
          <Button variant="ghost" disabled={busy !== null} onClick={() => setMode("idle")}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={vendor.form}>
      <p className={vendor.faint}>
        {chosen ? `${chosen.name} will run it.` : `${p.proposer.name} runs it unless you choose someone else.`}
      </p>
      {mode === "head" && <MemberPicker communityId={communityId} picked={head} max={1} onChange={setHead} />}
      <div className={vendor.actions}>
        <Button loading={busy === "approve"} disabled={!open || busy !== null} onClick={() => void run("approve")}>
          Approve
        </Button>
        {mode !== "head" && (
          <Button variant="secondary" disabled={!open || busy !== null} onClick={() => setMode("head")}>
            Choose the head
          </Button>
        )}
        <Button variant="secondary" disabled={!open || busy !== null} onClick={() => setMode("reject")}>
          Turn down
        </Button>
      </div>
    </div>
  );
}

function ProposalList({ institution, filter }: { institution: Institution; filter: Filter }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const communityId = institution.communityId ?? "";
  const load = useCallback((cursor?: string) => clubProposals(communityId, filter === "all" ? null : filter, cursor), [communityId, filter]);
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  return (
    <>
      {loading ? (
        <Loading rows={2} />
      ) : error && items.length === 0 ? (
        <Failed error={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <p className={vendor.muted}>
          {filter === "pending" ? "No proposals waiting. When a student proposes a club, it shows up here and you hear about it." : "None here."}
        </p>
      ) : (
        <ul className={styles.list}>
          {items.map((p) => (
            <ProposalCard key={p.id} proposal={p}>
              {p.status === "pending" && (
                <Answer
                  communityId={communityId}
                  proposal={p}
                  open={institution.status === "verified"}
                  onDone={(next, message) => {
                    toast(message, "success");
                    setItems((list) => (filter === "all" ? list.map((x) => (x.id === next.id ? next : x)) : list.filter((x) => x.id !== next.id)));
                  }}
                />
              )}
            </ProposalCard>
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
    </>
  );
}

function Proposals({ institution }: { institution: Institution }) {
  const [filter, setFilter] = useState<Filter>("pending");
  return (
    <>
      <Segmented label="Show" options={FILTERS} value={filter} onChange={setFilter} />
      <ProposalList key={filter} institution={institution} filter={filter} />
    </>
  );
}

/** Clubs its students proposed: approve one with a head, who becomes its admin, or turn it down with a reason. */
export function ClubProposalsScreen({ id }: { id: string }) {
  return (
    <Managed id={id} back={{ page: "clubs", label: "Clubs" }}>
      {(i) => (
        <>
          <h1 className={vendor.title}>Club proposals</h1>
          <NotVerifiedNote institution={i} />
          <p className={vendor.faint}>The head runs the club as its admin. Pick any of its linked students or representatives.</p>
          <Proposals institution={i} />
        </>
      )}
    </Managed>
  );
}
