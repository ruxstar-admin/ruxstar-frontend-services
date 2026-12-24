import Link from "next/link";
import type { ReactNode } from "react";
import { Tag, type TagTone } from "@/components/ui";
import type { ClubProposal, ProposalStatus } from "@/lib/api/communities";
import { ago, exact } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";

export const PROPOSAL_LABEL: Record<ProposalStatus, { label: string; tone: TagTone }> = {
  pending: { label: "Waiting", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Turned down", tone: "danger" },
};

/** One proposal: its name, who asked and when, and how it ended. `children` are the representatives' buttons. */
export function ProposalCard({ proposal: p, mine, children }: { proposal: ClubProposal; mine?: boolean; children?: ReactNode }) {
  const status = PROPOSAL_LABEL[p.status];
  return (
    <li className={vendor.card}>
      <div className={vendor.row}>
        <span className={vendor.rowText}>
          <span className={vendor.rowTitle}>{p.name}</span>
          <span className={vendor.muted} title={exact(p.createdAt)}>
            {mine ? `You proposed it ${ago(p.createdAt)}` : `By ${p.proposer.name} · ${ago(p.createdAt)}`}
          </span>
        </span>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>
      {p.about && <p className={vendor.muted}>{p.about}</p>}
      {p.status === "approved" && p.club && (
        <p>
          <Link href={`/communities/${p.club.id}`}>{p.club.name}</Link>
          {p.head ? ` is open, run by ${p.head.name}.` : " is open."}
        </p>
      )}
      {p.status === "rejected" && <p className={vendor.muted}>{p.reason ? `Why: ${p.reason}` : "No reason was given."}</p>}
      {children}
    </li>
  );
}
