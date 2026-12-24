"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { isCollegeAdmin } from "@/components/communities/CommunityFrame";
import { MemberPicker, type Picked } from "@/components/communities/MemberPicker";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { Button, useToast } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { CLUB_HEADS_MAX, communityMembers, getCommunity, setClubHeads, type Community } from "@/lib/api/communities";
import vendor from "@/components/vendor/vendor.module.css";

/** Every page of a club's members; clubs are small, and its heads can be anywhere in the newest-first list. */
async function headsOf(clubId: string): Promise<Picked[]> {
  const heads: Picked[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 20; page++) {
    const { items, nextCursor } = await communityMembers(clubId, cursor);
    heads.push(...items.filter((m) => m.role === "admin"));
    if (!nextCursor) break;
    cursor = nextCursor;
  }
  return heads;
}

async function loadClub(id: string) {
  const club = await getCommunity(id);
  const college = club.kind === "club" && club.parent ? await getCommunity(club.parent.id) : null;
  return { club, college, heads: college && isCollegeAdmin(college) ? await headsOf(id) : [] };
}

function Heads({ club, college, heads }: { club: Community; college: Community; heads: Picked[] }) {
  const router = useRouter();
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [picked, setPicked] = useState<Picked[]>(heads);
  const [saving, setSaving] = useState(false);
  const same = picked.length === heads.length && picked.every((p) => heads.some((h) => h.id === p.id));

  const save = async () => {
    if (!picked.length || saving) return;
    setSaving(true);
    try {
      const now = await setClubHeads(club.id, picked.map((p) => p.id));
      toast(`${club.name} has ${now.length === 1 ? "1 head" : `${now.length} heads`} now. New heads were told.`, "success");
      router.push(`/communities/${club.id}/members`);
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`${vendor.card} ${vendor.form}`}>
      <p className={vendor.faint}>
        {`Heads run the club as its admins: they post, make announcements and choose who else can post. Choose 1 to ${CLUB_HEADS_MAX} of ${college.name}'s students or representatives. Heads you leave out stay as members.`}
      </p>
      <MemberPicker communityId={college.id} picked={picked} max={CLUB_HEADS_MAX} onChange={setPicked} />
      <div className={vendor.actions}>
        <Button loading={saving} disabled={!picked.length || same} onClick={() => void save()}>
          Save heads
        </Button>
      </div>
    </div>
  );
}

/** A club's heads, which its college's verified representatives choose. */
export function HeadsScreen({ id }: { id: string }) {
  const { data, error, reload } = useLoad(() => loadClub(id), id);
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const { club, college, heads } = data;
  return (
    <div className={vendor.page}>
      <Back href={`/communities/${club.id}`}>{club.name}</Back>
      <h1 className={vendor.title}>Heads</h1>
      {!college ? (
        <Empty title="Only clubs have heads" />
      ) : !isCollegeAdmin(college) ? (
        <Empty title="For its college's representatives">
          <p>{`Only ${college.name}'s representatives verified by Ruxstar choose its clubs' heads.`}</p>
        </Empty>
      ) : (
        <Heads club={club} college={college} heads={heads} />
      )}
    </div>
  );
}
