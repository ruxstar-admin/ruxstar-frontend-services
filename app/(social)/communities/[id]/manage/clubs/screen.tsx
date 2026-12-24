"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { CommunityRow } from "@/components/communities/CommunityRow";
import { Managed, NotVerifiedNote } from "@/components/institutions/manage";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Icon, Input, Skeleton, useToast } from "@/components/ui";
import { Failed, TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { COMMUNITY_ABOUT_MAX, COMMUNITY_NAME_MAX, COMMUNITY_NAME_MIN } from "@/lib/api/communities";
import { institutionClubs, startClub, type Institution } from "@/lib/api/institutions";
import { manageHref } from "@/lib/institutions";
import social from "@/components/social/social.module.css";
import vendor from "@/components/vendor/vendor.module.css";

/** You become its admin; only its linked students and verified representatives can join. */
function StartClub({ institution }: { institution: Institution }) {
  const router = useRouter();
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const key = useRef(newIdempotencyKey());
  const ready = name.trim().length >= COMMUNITY_NAME_MIN && institution.status === "verified";

  const submit = async () => {
    if (!ready || saving) return;
    setSaving(true);
    setNameError(undefined);
    try {
      const made = await startClub(institution.id, { name: name.trim(), ...(about.trim() ? { about: about.trim() } : {}) }, key.current);
      key.current = newIdempotencyKey();
      toast(`${made.name} is ready. You are its admin.`, "success");
      router.push(`/communities/${made.id}`);
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (err instanceof ApiError && err.code === "COMMUNITY_NAME_TAKEN") setNameError(err.message);
      else if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className={`${vendor.card} ${vendor.form}`}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <h2 className={vendor.section}>Start a club</h2>
      <Input
        label="Name"
        value={name}
        minLength={COMMUNITY_NAME_MIN}
        maxLength={COMMUNITY_NAME_MAX}
        error={nameError}
        hint="No two communities can have names that read the same."
        onChange={(e) => {
          setName(e.target.value);
          setNameError(undefined);
        }}
      />
      <TextArea label="About (optional)" value={about} max={COMMUNITY_ABOUT_MAX} placeholder="What is it for, and who should join?" onChange={setAbout} />
      <p className={vendor.faint}>{`Only ${institution.name}'s linked students and its representatives can join. You are its admin and choose who else can post.`}</p>
      <div className={vendor.actions}>
        <Button type="submit" loading={saving} disabled={!ready}>
          Start club
        </Button>
      </div>
    </form>
  );
}

function Clubs({ institution }: { institution: Institution }) {
  const load = useCallback((cursor?: string) => institutionClubs(institution.id, cursor), [institution.id]);
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages(load);
  if (loading) return <Skeleton height={68} radius={14} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={vendor.muted}>No clubs yet.</p>;
  return (
    <>
      <ul className={social.rows}>
        {items.map((c) => (
          <CommunityRow key={c.id} community={c} />
        ))}
      </ul>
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

/** The institution's clubs, newest first, and starting one. */
export function ClubsScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <div className={vendor.head}>
            <h1 className={vendor.title}>Clubs</h1>
            <ButtonLink href={manageHref(i, "club-proposals")} variant="secondary" icon={<Icon name="users" size={18} />}>
              Club proposals
            </ButtonLink>
          </div>
          <NotVerifiedNote institution={i} />
          <p className={vendor.faint}>To change who runs a club, open it and choose Heads.</p>
          <Clubs institution={i} />
          {i.status === "verified" && <StartClub institution={i} />}
        </>
      )}
    </Managed>
  );
}
