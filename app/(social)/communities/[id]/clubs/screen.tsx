"use client";

import { useCallback, useState } from "react";
import { CommunityFrame, isCollegeAdmin } from "@/components/communities/CommunityFrame";
import { CommunityRow } from "@/components/communities/CommunityRow";
import { ProposalCard } from "@/components/communities/proposals";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Icon, Input, Skeleton, useToast } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import {
  clubProposals,
  communityClubs,
  COMMUNITY_ABOUT_MAX,
  COMMUNITY_NAME_MAX,
  COMMUNITY_NAME_MIN,
  proposeClub,
  type ClubProposal,
  type Community,
} from "@/lib/api/communities";
import menu from "@/components/social/PostCard.module.css";
import social from "@/components/social/social.module.css";
import inst from "@/components/institutions/institutions.module.css";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/communities/communities.module.css";

/** A linked student's idea for a club; its representatives approve it with a head or turn it down. */
function ProposeForm({ community: c, onSent, onCancel }: { community: Community; onSent: (p: ClubProposal) => void; onCancel: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const ready = name.trim().length >= COMMUNITY_NAME_MIN;

  const send = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setNameError(undefined);
    try {
      const sent = await proposeClub(c.id, { name: name.trim(), ...(about.trim() ? { about: about.trim() } : {}) });
      toast(`Sent. ${c.name}'s representatives will answer.`, "success");
      onSent(sent);
    } catch (err) {
      if (err instanceof ApiError && err.code === "COMMUNITY_NAME_TAKEN") setNameError(err.message);
      else if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className={styles.panel}
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <div className={styles.form}>
        <p>Suggest a club for its students. If its representatives approve it, you run it as its head.</p>
        <Input
          label="Name"
          value={name}
          minLength={COMMUNITY_NAME_MIN}
          maxLength={COMMUNITY_NAME_MAX}
          error={nameError}
          onChange={(e) => {
            setName(e.target.value);
            setNameError(undefined);
          }}
        />
        <TextArea label="About (optional)" value={about} max={COMMUNITY_ABOUT_MAX} placeholder="What is it for, and who should join?" onChange={setAbout} />
        <div className={menu.confirmActions}>
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!ready}>
            Send proposal
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Your own proposals here, and proposing another once none is waiting. */
function MyProposals({ community: c }: { community: Community }) {
  const load = useCallback((cursor?: string) => clubProposals(c.id, null, cursor), [c.id]);
  const { items, setItems, loading } = usePages(load);
  const [proposing, setProposing] = useState(false);
  const waiting = items.some((p) => p.status === "pending");
  const open = c.college?.status === "verified";

  if (loading) return null;
  return (
    <>
      {proposing ? (
        <ProposeForm
          community={c}
          onCancel={() => setProposing(false)}
          onSent={(p) => {
            setProposing(false);
            setItems((list) => [p, ...list]);
          }}
        />
      ) : (
        open &&
        !waiting && (
          <div>
            <Button variant="secondary" onClick={() => setProposing(true)} icon={<Icon name="plus" size={18} />}>
              Propose a club
            </Button>
          </div>
        )
      )}
      {items.length > 0 && (
        <section className={inst.list} aria-label="Your proposals">
          <h2 className={social.section}>Your proposals</h2>
          <ul className={inst.list}>
            {items.map((p) => (
              <ProposalCard key={p.id} proposal={p} mine />
            ))}
          </ul>
          {waiting && <p className={styles.note}>You can propose another once its representatives answer this one.</p>}
        </section>
      )}
    </>
  );
}

function Clubs({ community: c }: { community: Community }) {
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => communityClubs(c.id, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);
  const admin = isCollegeAdmin(c);
  const canStart = admin && c.college?.status === "verified";
  const student = c.college?.me.student === "active" && !admin;

  return (
    <>
      {admin && (
        <div className={vendor.actions}>
          {canStart && (
            <ButtonLink href={`/communities/${c.id}/manage/clubs`} variant="secondary" icon={<Icon name="plus" size={18} />}>
              Start a club
            </ButtonLink>
          )}
          <ButtonLink href={`/communities/${c.id}/manage/club-proposals`} variant="secondary" icon={<Icon name="users" size={18} />}>
            Club proposals
          </ButtonLink>
        </div>
      )}
      {student && <MyProposals community={c} />}
      {loading ? (
        <div aria-busy>
          <Skeleton height={68} radius={14} />
          <Skeleton height={68} radius={14} />
        </div>
      ) : error && items.length === 0 ? (
        <div className={social.failed} role="alert">
          <p>{formError(error).message}</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <Empty title="No clubs yet">
          <p>
            {admin ? "Start one for its students." : student ? "Propose one, and run it once its representatives approve." : "Its representatives start clubs for its students."}
          </p>
        </Empty>
      ) : (
        <ul className={social.rows}>
          {items.map((club) => (
            <CommunityRow key={club.id} community={club} />
          ))}
          {hasMore && <li ref={sentinel} className={social.sentinel} aria-hidden />}
          {loadingMore && <Skeleton height={68} radius={14} />}
        </ul>
      )}
      {c.college?.me.student !== "active" && !admin && items.length > 0 && (
        <p className={styles.note}>Only its linked students and representatives can join its clubs.</p>
      )}
    </>
  );
}

/** A college's clubs. Its representatives start them; its students join them. */
export function CommunityClubsScreen({ id, initial }: { id: string; initial: Community | null }) {
  return (
    <CommunityFrame id={id} initial={initial} tab="clubs">
      {(community) =>
        community.kind === "college" ? (
          <Clubs community={community} />
        ) : (
          <Empty title="No clubs here">
            <p>Only colleges have clubs.</p>
          </Empty>
        )
      }
    </CommunityFrame>
  );
}
