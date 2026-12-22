"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CommunityMark, membersLabel } from "@/components/communities/CommunityRow";
import { Composer } from "@/components/social/Composer";
import { Empty, PostList } from "@/components/social/PostList";
import { useMe, useOnSignedOut, useSignInFirst } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, ButtonLink, Icon, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { canPost, communityPosts, getCommunity, joinCommunity, leaveCommunity, ROLE_LABEL, type Community } from "@/lib/api/communities";
import menu from "@/components/social/PostCard.module.css";
import social from "@/components/social/social.module.css";
import styles from "@/components/communities/communities.module.css";

/** The leave confirmation. A last member who is the admin closes the community by leaving. */
function leaveText(c: Community) {
  if (c.myRole === "admin" && c.memberCount <= 1) {
    return { text: "You are its only member, so leaving closes it. Its name stays taken and no one can join it again.", confirm: "Leave and close" };
  }
  if (c.myRole === "admin") return { text: "If you are its only admin, make someone else an admin first. You can join again later.", confirm: "Leave" };
  return { text: `Leave ${c.name}? Its posts stay public, and you can join again later.`, confirm: "Leave" };
}

/** A community: what it is about, joining and leaving, its posts, and a composer for its admins and posters. */
export function CommunityScreen({ initial }: { initial: Community }) {
  const me = useMe();
  const router = useRouter();
  const toast = useToast();
  const signInFirst = useSignInFirst();
  const onSignedOut = useOnSignedOut();
  const [community, setCommunity] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const pages = usePages((cursor) => communityPosts(initial.id, cursor));
  const { setItems } = pages;
  const id = initial.id;

  // The server page is rendered signed out; your role in it comes from a signed-in read.
  const meId = me?.id;
  useEffect(() => {
    if (!meId) return;
    let live = true;
    getCommunity(id).then(
      (c) => live && setCommunity(c),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [id, meId]);

  const fail = (err: unknown) => {
    if (!onSignedOut(err)) toast(formError(err).message, "danger");
  };

  const join = async () => {
    if (me === null) return signInFirst();
    if (!me) return;
    setBusy(true);
    try {
      setCommunity(await joinCommunity(id));
      toast(`You joined ${community.name}.`, "success");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    setBusy(true);
    try {
      const after = await leaveCommunity(id);
      setLeaving(false);
      // No members left: it closed.
      if (after.memberCount === 0) {
        toast(`${community.name} is closed.`, "success");
        router.push("/messages");
      } else {
        setCommunity(after);
        toast(`You left ${community.name}.`);
      }
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const admin = community.myRole === "admin";
  const copy = leaveText(community);

  return (
    <div className={social.column}>
      <Link href="/communities" className={social.back}>
        <Icon name="arrow-left" size={18} /> Communities
      </Link>

      <header className={styles.head}>
        <CommunityMark name={community.name} large />
        <h1 className={social.title}>{community.name}</h1>
        <Link href={`/communities/${id}/members`} className={styles.members}>
          {membersLabel(community.memberCount)}
        </Link>
        {community.myRole && <Tag tone={community.myRole === "member" ? "neutral" : "solid"}>{ROLE_LABEL[community.myRole]}</Tag>}
        {community.institutionId && (
          <Link href={`/institutions/${community.institutionId}`} className={styles.members}>
            A club for an institution’s students
          </Link>
        )}
        {community.about && <p className={styles.about}>{community.about}</p>}
        <div className={styles.actions}>
          {community.myRole === null ? (
            <Button onClick={join} loading={busy} disabled={me === undefined} icon={<Icon name="plus" size={18} />}>
              Join
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => setLeaving(true)} disabled={leaving}>
              Leave
            </Button>
          )}
          <ButtonLink href={`/communities/${id}/members`} variant="secondary" icon={<Icon name="users" size={18} />}>
            Members
          </ButtonLink>
          {admin && (
            <ButtonLink href={`/communities/${id}/edit`} variant="secondary" icon={<Icon name="edit" size={18} />}>
              Edit
            </ButtonLink>
          )}
        </div>
        {community.myRole && !canPost(community.myRole) && <p className={styles.note}>Only its admins and the people they let post can post here.</p>}
      </header>

      {leaving && (
        <div className={styles.panel}>
          <div className={menu.confirm}>
            <p>{copy.text}</p>
            <div className={menu.confirmActions}>
              <Button variant="ghost" onClick={() => setLeaving(false)}>
                Cancel
              </Button>
              <Button variant="danger" loading={busy} onClick={leave}>
                {copy.confirm}
              </Button>
            </div>
          </div>
        </div>
      )}

      {me && canPost(community.myRole) && (
        <Composer me={me} community={{ id, name: community.name }} onPosted={(post) => setItems((list) => [post, ...list.filter((p) => p.id !== post.id)])} />
      )}

      <PostList
        pages={pages}
        canRemove={admin}
        empty={
          <Empty title="No posts yet">
            <p>{canPost(community.myRole) ? "Be the first to post here." : "Its admins have not posted yet."}</p>
          </Empty>
        }
      />
    </div>
  );
}
