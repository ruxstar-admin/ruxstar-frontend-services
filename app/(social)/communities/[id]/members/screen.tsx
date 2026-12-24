"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CommunityFrame } from "@/components/communities/CommunityFrame";
import { Avatar } from "@/components/profile/Avatar";
import { Empty } from "@/components/social/PostList";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { Button, Icon, Skeleton, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import {
  communityMembers,
  removeMember,
  ROLE_LABEL,
  roleChanges,
  setMemberRole,
  type Community,
  type CommunityMember,
  type CommunityRole,
} from "@/lib/api/communities";
import menu from "@/components/social/PostCard.module.css";
import social from "@/components/social/social.module.css";

function MemberMenu({
  member,
  college,
  onRole,
  onRemove,
}: {
  member: CommunityMember;
  /** A college's admins are its representatives: no one is made or unmade admin here, and removing ends a student's link. */
  college: boolean;
  onRole: (role: CommunityRole) => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const changes = roleChanges(member.role).filter((c) => !college || c.role !== "admin");
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    await action();
    setBusy(false);
    setOpen(false);
  };

  return (
    <div className={menu.menuRoot} ref={root}>
      <button
        type="button"
        className={menu.iconButton}
        aria-label={`Options for ${member.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setConfirming(false);
          setOpen((o) => !o);
        }}
      >
        <Icon name="more" size={20} />
      </button>
      {open && (
        <div className={menu.menu} role="menu">
          {confirming ? (
            <div className={menu.confirm}>
              <p>
                {college
                  ? `Remove ${member.name}? It ends their link as a student, and they leave its clubs. They can ask again.`
                  : `Remove ${member.name} from the community? They can join again.`}
              </p>
              <div className={menu.confirmActions}>
                <Button variant="ghost" onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
                <Button variant="danger" loading={busy} onClick={() => run(onRemove)}>
                  Remove
                </Button>
              </div>
            </div>
          ) : (
            <>
              <Link href={`/u/${member.username}`} role="menuitem" className={menu.menuItem}>
                <Icon name="user" size={18} /> View profile
              </Link>
              {changes.map((change) => (
                <button key={change.role} type="button" role="menuitem" className={menu.menuItem} disabled={busy} onClick={() => run(() => onRole(change.role))}>
                  <Icon name={change.role === "admin" ? "shield" : change.role === "poster" ? "edit" : "minus"} size={18} /> {change.title}
                </button>
              ))}
              <button type="button" role="menuitem" className={menu.menuItem} data-danger onClick={() => setConfirming(true)}>
                <Icon name="close" size={18} /> Remove
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Members({ community, setCommunity }: { community: Community; setCommunity: (c: Community) => void }) {
  const me = useMe();
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const id = community.id;
  const pages = usePages((cursor) => communityMembers(id, cursor));
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = pages;
  const sentinel = useNearEnd(more, hasMore && !error);
  const meId = me?.id;
  const admin = community.myRole === "admin";
  const college = community.kind === "college";

  const fail = (err: unknown) => {
    if (!onSignedOut(err)) toast(formError(err).message, "danger");
  };

  if (loading) {
    return (
      <div aria-busy>
        <Skeleton height={68} radius={14} />
        <Skeleton height={68} radius={14} />
        <Skeleton height={68} radius={14} />
      </div>
    );
  }
  if (error && items.length === 0) {
    return (
      <div className={social.failed} role="alert">
        <p>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (items.length === 0) return <Empty title="No members" />;

  return (
    <ul className={social.rows}>
      {items.map((m) => {
        const mine = m.id === meId;
        return (
          <li key={m.id} className={social.personRow}>
            <Link href={`/u/${m.username}`} className={social.row}>
              <Avatar name={m.name} url={m.avatarUrl} size={44} />
              <span className={social.rowText}>
                <span className={social.rowTitle}>{mine ? `${m.name} (you)` : m.name}</span>
                <span className={social.rowSub}>@{m.username}</span>
              </span>
              {m.role !== "member" && <Tag tone="solid">{m.role === "admin" && college ? "Representative" : m.role === "admin" && community.kind === "club" ? "Head" : ROLE_LABEL[m.role]}</Tag>}
            </Link>
            {admin && !mine && !(college && m.role === "admin") && (
              <MemberMenu
                member={m}
                college={college}
                onRole={async (role) => {
                  try {
                    await setMemberRole(id, m.id, role);
                    setItems((list) => list.map((x) => (x.id === m.id ? { ...x, role } : x)));
                  } catch (err) {
                    fail(err);
                  }
                }}
                onRemove={async () => {
                  try {
                    await removeMember(id, m.id);
                    setItems((list) => list.filter((x) => x.id !== m.id));
                    setCommunity({ ...community, memberCount: Math.max(0, community.memberCount - 1) });
                  } catch (err) {
                    fail(err);
                  }
                }}
              />
            )}
          </li>
        );
      })}
      {hasMore && <li ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && <Skeleton height={68} radius={14} />}
    </ul>
  );
}

/** A community's members, newest first. Its admins change roles and remove people here; a college's are its representatives. */
export function CommunityMembersScreen({ id, initial }: { id: string; initial: Community | null }) {
  return (
    <CommunityFrame id={id} initial={initial} tab="members">
      {(community, setCommunity) => <Members community={community} setCommunity={setCommunity} />}
    </CommunityFrame>
  );
}