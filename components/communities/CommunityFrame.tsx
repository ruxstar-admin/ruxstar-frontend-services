"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Avatar } from "@/components/profile/Avatar";
import { Empty } from "@/components/social/PostList";
import { useMe, useOnSignedOut, useSignInFirst } from "@/components/social/session";
import { JoinForm, joinInput } from "@/components/institutions/JoinForm";
import { Button, ButtonLink, Icon, Skeleton, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { POSITION_LABEL } from "@/lib/api/colleges";
import { canPost, getCommunity, joinCommunity, leaveCommunity, ROLE_LABEL, type Community } from "@/lib/api/communities";
import { manageHref, placeWord, plural, REP_LABEL } from "@/lib/institutions";
import { ago, exact } from "@/lib/time";
import { CommunityLogo, kindLine, membersLabel } from "./CommunityRow";
import menu from "@/components/social/PostCard.module.css";
import social from "@/components/social/social.module.css";
import styles from "./communities.module.css";

export type CommunityTab = "posts" | "announcements" | "events" | "clubs" | "members" | "about";

const TABS: { tab: CommunityTab; label: string; path: string; colleges?: boolean }[] = [
  { tab: "posts", label: "Posts", path: "" },
  { tab: "announcements", label: "Announcements", path: "/announcements" },
  { tab: "events", label: "Events", path: "/events" },
  { tab: "clubs", label: "Clubs", path: "/clubs", colleges: true },
  { tab: "members", label: "Members", path: "/members" },
  { tab: "about", label: "About", path: "/about" },
];

/** The college's links for its institution's manage pages. */
export const collegeLinks = (c: Community) => ({ id: c.institutionId ?? "", communityId: c.id });

/** A college's admins are its verified representatives. */
export const isCollegeAdmin = (c: Community) => c.college?.me.representative === "verified";

/** The leave confirmation for each kind and place in it. */
function leaveText(c: Community) {
  if (c.college) {
    return c.college.me.student === "requested"
      ? { text: `Take back your request to join ${c.name}?`, confirm: "Take it back" }
      : { text: `Leave ${c.name}? It ends your link as its student immediately: it stops seeing your student details, your new purchases earn it nothing, and you leave its clubs too. You keep the records it issued. You can ask again later.`, confirm: "Leave" };
  }
  if (c.myRole === "admin" && c.memberCount <= 1) {
    return { text: "You are its only member, so leaving closes it. Its name stays taken and no one can join it again.", confirm: "Leave and close" };
  }
  if (c.myRole === "admin") return { text: "If you are its only admin, make someone else an admin first. You can join again later.", confirm: "Leave" };
  return { text: `Leave ${c.name}? You can join again later.`, confirm: "Leave" };
}

/** What your place in a college means, when it needs saying. */
function Standing({ community: c }: { community: Community }) {
  const college = c.college;
  if (!college) return null;
  const rep = college.me.representative;
  if (college.status === "suspended") {
    return <p className={styles.panel}>Ruxstar put this college on hold. No one can join it or start clubs for now.</p>;
  }
  if (rep === "pending" || rep === "rejected" || rep === "revoked") {
    return (
      <div className={styles.panel}>
        <p>
          {rep === "pending"
            ? "Ruxstar is checking you as its representative."
            : rep === "rejected"
              ? "Ruxstar didn't verify you as its representative. Send your proof again."
              : "Ruxstar took away your access as its representative."}
        </p>
        <div>
          <ButtonLink href={manageHref(collegeLinks(c), "proof")} variant="secondary">
            {rep === "pending" ? "Change your proof" : rep === "rejected" ? "See why and send again" : "See why"}
          </ButtonLink>
        </div>
      </div>
    );
  }
  if (college.me.student === "requested") {
    return (
      <div className={styles.panel}>
        <p>Your request is pending. Its representatives check your details, and see nothing from your Passport until they approve you.</p>
        <div>
          <ButtonLink href="/passport/institutions" variant="secondary">
            See or correct your request
          </ButtonLink>
        </div>
      </div>
    );
  }
  const turnedDown = college.me.studentRejection;
  if (turnedDown && college.me.student === null) {
    return (
      <p className={styles.panel} title={exact(turnedDown.at)}>
        {`Its representatives turned down your request ${ago(turnedDown.at)}${turnedDown.reason ? `: ${turnedDown.reason}` : "."} You can ask again.`}
      </p>
    );
  }
  return null;
}

/** The faces of a college or club, right under its profile. */
function RunBy({ title, people }: { title: string; people: { user: Community["admins"][number]; role: string }[] }) {
  if (!people.length) return null;
  return (
    <section aria-label={title}>
      <h2 className={social.section}>{title}</h2>
      <ul className={styles.faces}>
        {people.map(({ user, role }) => (
          <li key={`${user.id}-${role}`}>
            <Link href={`/u/${user.username ?? user.id}`} className={styles.face}>
              <Avatar name={user.name} url={user.avatarUrl} size={52} />
              <span className={styles.faceName}>{user.name}</span>
              <span className={styles.line}>{role}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Header({ community: c, setCommunity }: { community: Community; setCommunity: (c: Community) => void }) {
  const me = useMe();
  const router = useRouter();
  const toast = useToast();
  const signInFirst = useSignInFirst();
  const onSignedOut = useOnSignedOut();
  const [busy, setBusy] = useState(false);
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [collegeRep, setCollegeRep] = useState(false);

  // A club's heads are chosen by its college's representatives, which only the college's own view says.
  const parentId = c.kind === "club" ? (c.parent?.id ?? null) : null;
  const meId = me?.id;
  useEffect(() => {
    if (!parentId || !meId) return;
    let live = true;
    getCommunity(parentId).then(
      (p) => live && setCollegeRep(isCollegeAdmin(p)),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [parentId, meId]);

  const college = c.college;
  const held = college?.status === "suspended";
  const rep = college?.me.representative ?? null;
  const student = college?.me.student ?? null;
  const admin = c.myRole === "admin";
  // A college's representatives run it and can't leave; a student who asked can take it back.
  const canLeave = college ? !isCollegeAdmin(c) && (c.myRole !== null || student === "requested") : c.myRole !== null;
  const canJoin = c.myRole === null && student === null && !held;
  const copy = leaveText(c);
  const line = kindLine(c);

  const fail = (err: unknown) => {
    if (!onSignedOut(err)) toast(formError(err).message, "danger");
  };

  const join = async () => {
    if (me === null) return signInFirst();
    if (!me) return;
    if (college) return setJoining(true);
    setBusy(true);
    try {
      setCommunity(await joinCommunity(c.id));
      toast(`You joined ${c.name}.`, "success");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    setBusy(true);
    try {
      const after = await leaveCommunity(c.id);
      setLeaving(false);
      // No members left: it closed.
      if (!college && after.memberCount === 0) {
        toast(`${c.name} is closed.`, "success");
        router.push("/feed?tab=communities");
      } else {
        // A college's answer may still show the old link; read it again.
        setCommunity(college ? await getCommunity(c.id) : after);
        toast(student === "requested" ? "Request taken back." : `You left ${c.name}.`);
      }
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {college?.cover && <img src={college.cover.url} alt="" width={college.cover.width} height={college.cover.height} className={styles.cover} />}
      <header className={styles.head}>
        <CommunityLogo community={c} large />
        <h1 className={social.title}>{c.name}</h1>
        {line && (
          <span className={styles.line}>
            {c.kind === "club" && c.parent ? <Link href={`/communities/${c.parent.id}`}>{line}</Link> : line}
          </span>
        )}
        <span className={styles.line}>
          <Link href={`/communities/${c.id}/members`} className={styles.members}>
            {membersLabel(c.memberCount)}
          </Link>
          {college && ` · ${plural(college.clubCount, "club")}`}
        </span>
        {college && (
          <span className={styles.line}>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name}, ${college.address}`)}`} target="_blank" rel="noopener noreferrer">
              {college.address}
            </a>
          </span>
        )}
        <div className={styles.tags}>
          {held && <Tag tone="danger">On hold</Tag>}
          {c.myRole && <Tag tone={c.myRole === "member" ? "neutral" : "solid"}>{isCollegeAdmin(c) ? "Representative" : ROLE_LABEL[c.myRole]}</Tag>}
          {student === "requested" && <Tag tone="warning">Pending</Tag>}
          {rep && rep !== "verified" && <Tag tone={REP_LABEL[rep].tone}>{`You: ${REP_LABEL[rep].label.toLowerCase()}`}</Tag>}
        </div>
        {!college && c.about && <p className={styles.about}>{c.about}</p>}
        <div className={styles.actions}>
          {canJoin && !joining && (
            <Button onClick={() => void join()} loading={busy} disabled={me === undefined} icon={<Icon name="plus" size={18} />}>
              {college ? `Set as current ${placeWord(college.type)}` : "Join"}
            </Button>
          )}
          {canLeave && !leaving && (
            <Button variant="secondary" onClick={() => setLeaving(true)}>
              {student === "requested" ? "Take back request" : "Leave"}
            </Button>
          )}
          {college && isCollegeAdmin(c) && (
            <ButtonLink href={`/communities/${c.id}/manage`} variant="secondary" icon={<Icon name="grid" size={18} />}>
              Manage
            </ButtonLink>
          )}
          {!college && admin && (
            <ButtonLink href={`/communities/${c.id}/edit`} variant="secondary" icon={<Icon name="edit" size={18} />}>
              Edit
            </ButtonLink>
          )}
          {collegeRep && parentId && (
            <ButtonLink href={`/communities/${c.id}/heads`} variant="secondary" icon={<Icon name="users" size={18} />}>
              Heads
            </ButtonLink>
          )}
          {c.kind === "club" && (collegeRep || admin) && (
            <ButtonLink href={`/communities/${c.id}/budget`} variant="secondary" icon={<Icon name="wallet" size={18} />}>
              Budget
            </ButtonLink>
          )}
        </div>
        {c.myRole && !canPost(c.myRole) && <p className={styles.note}>Only its admins and the people they let post can post here.</p>}
        {c.kind === "club" && c.myRole === null && <p className={styles.note}>Only its college’s students and representatives can join.</p>}
      </header>

      <RunBy
        title={c.kind === "club" ? "Club admins" : "Campus ambassadors"}
        people={c.kind === "club" ? c.admins.map((user) => ({ user, role: "Admin" })) : c.ambassadors.map((a) => ({ user: a.user, role: POSITION_LABEL[a.position] }))}
      />

      <Standing community={c} />

      {joining && college && (
        <JoinForm
          institution={{ name: c.name, type: college.type }}
          onCancel={() => setJoining(false)}
          onSend={async (details) => {
            const next = await joinCommunity(c.id, joinInput(details));
            setJoining(false);
            setCommunity(next);
            toast(next.requested ? `Asked. ${c.name}'s representatives will answer.` : `You joined ${c.name}.`, "success");
          }}
        />
      )}

      {leaving && (
        <div className={styles.panel}>
          <div className={menu.confirm}>
            <p>{copy.text}</p>
            <div className={menu.confirmActions}>
              <Button variant="ghost" onClick={() => setLeaving(false)} disabled={busy}>
                Cancel
              </Button>
              <Button variant="danger" loading={busy} onClick={() => void leave()}>
                {copy.confirm}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * A community of any kind with its tabs: Posts, Announcements, Events, Clubs (colleges), Members and About. The server page renders it
 * signed out; your place in it comes from a signed-in read here.
 */
export function CommunityFrame({
  id,
  initial,
  tab,
  children,
}: {
  id: string;
  initial: Community | null;
  tab: CommunityTab;
  children: (community: Community, setCommunity: (c: Community) => void) => ReactNode;
}) {
  const me = useMe();
  const [community, setCommunity] = useState<Community | null>(initial);
  const [error, setError] = useState<unknown>(null);

  const meId = me?.id;
  const known = me !== undefined;
  useEffect(() => {
    if (!known || (!meId && initial)) return;
    let live = true;
    getCommunity(id).then(
      (c) => live && setCommunity(c),
      (err) => live && setError(err),
    );
    return () => {
      live = false;
    };
  }, [id, meId, known, initial]);

  if (!community) {
    return (
      <div className={social.column}>
        <Link href="/communities" className={social.back}>
          <Icon name="arrow-left" size={18} /> Communities
        </Link>
        {error ? (
          <Empty title="That community isn’t here">
            <p>{formError(error).message}</p>
          </Empty>
        ) : (
          <Skeleton height={320} radius={18} />
        )}
      </div>
    );
  }

  return (
    <div className={social.column}>
      <Link href="/communities" className={social.back}>
        <Icon name="arrow-left" size={18} /> Communities
      </Link>
      <Header community={community} setCommunity={setCommunity} />
      <nav className={styles.tabs} aria-label={community.name}>
        {TABS.filter((t) => !t.colleges || community.kind === "college").map((t) => (
          <Link key={t.tab} href={`/communities/${id}${t.path}`} className={styles.tab} aria-current={t.tab === tab ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>
      {children(community, setCommunity)}
    </div>
  );
}
