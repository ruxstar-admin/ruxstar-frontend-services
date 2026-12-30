"use client";

import Link from "next/link";
import { memo, useEffect, useRef, useState, type KeyboardEvent as KeyEvent } from "react";
import { SharePostDialog } from "@/components/chat/SharePostDialog";
import { VerifiedTick } from "@/components/kyc/VerifiedTick";
import { Avatar } from "@/components/profile/Avatar";
import { Button, ButtonLink, Icon, Switch, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { deletePost, editPost, notInterested, POST_TEXT_MAX, REPORT_REASONS, reportPost, setAnnouncement, setLike, setSave, type Post, type ReportReason } from "@/lib/api/social";
import { listingOf } from "@/lib/listings";
import { ago, compact, exact } from "@/lib/time";
import { Mentions } from "./Mentions";
import { OfferLine } from "./OfferLine";
import { PostPhotos } from "./PostPhotos";
import { PostResults } from "./PostResults";
import { PostText } from "./PostText";
import { useMe, useOnSignedOut, useSignInFirst } from "./session";
import { useSeen } from "./use-seen";
import styles from "./PostCard.module.css";

interface PostCardProps {
  post: Post;
  onChange: (post: Post) => void;
  onRemove: (id: string) => void;
  /** Above the fold: load its photos straight away. */
  eager?: boolean;
  /** On the post's own page the comment button scrolls instead of linking. */
  onComment?: () => void;
  /** A community's admins can delete other people's posts there. */
  canRemove?: boolean;
  /** A community's admins (a club's heads) mark its posts as announcements. */
  canAnnounce?: boolean;
  /** In the feed: "Not interested" takes a post out of it. */
  canDismiss?: boolean;
}

const EVENT_STATUS = { sold_out: "Sold out", ended: "Event over", cancelled: "Cancelled" } as const;

type MenuView = "main" | "delete" | "report" | "reported";

function Menu({
  post,
  onEdit,
  onChange,
  onRemove,
  canRemove,
  canAnnounce,
  canDismiss,
}: {
  post: Post;
  onEdit: () => void;
  onChange: (post: Post) => void;
  onRemove: (id: string) => void;
  canRemove?: boolean;
  canAnnounce?: boolean;
  canDismiss?: boolean;
}) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<MenuView>("main");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        setOpen(false);
        trigger.current?.focus();
      } else if (!root.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  // Opening, or moving to the delete or report step, puts focus on its first choice.
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
  }, [open, view]);

  const onMenuKey = (event: KeyEvent) => {
    if (event.key === "Tab") return setOpen(false);
    const items = [...(list.current?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const go = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[event.key];
    if (go === undefined || items.length === 0) return;
    event.preventDefault();
    items[(go + items.length) % items.length]?.focus();
  };

  const run = async (action: () => Promise<unknown>, done: () => void) => {
    setBusy(true);
    try {
      await action();
      done();
      setOpen(false);
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const report = async (reason: ReportReason) => {
    setBusy(true);
    try {
      setReference(await reportPost(post.id, reason));
      setView("reported");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.menuRoot} ref={root}>
      <button
        ref={trigger}
        type="button"
        className={styles.iconButton}
        aria-label="Post options"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `menu-${post.id}` : undefined}
        onClick={() => {
          setView("main");
          setOpen((o) => !o);
        }}
      >
        <Icon name="more" size={20} />
      </button>
      {open && (
        <div ref={list} id={`menu-${post.id}`} className={styles.menu} role="menu" aria-label="Post options" onKeyDown={onMenuKey}>
          {view === "main" && canAnnounce && post.communityId && (
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              disabled={busy}
              onClick={() =>
                run(
                  () => setAnnouncement(post.id, !post.announcement).then(onChange),
                  () => toast(post.announcement ? "No longer an announcement." : "Marked as an announcement. Its members are told.", "success"),
                )
              }
            >
              <Icon name="bell" size={18} /> {post.announcement ? "Remove announcement" : "Mark as announcement"}
            </button>
          )}
          {view === "main" &&
            (post.mine ? (
              <>
                <button type="button" role="menuitem" className={styles.menuItem} onClick={() => (setOpen(false), onEdit())}>
                  <Icon name="edit" size={18} /> Edit
                </button>
                <button type="button" role="menuitem" className={styles.menuItem} data-danger onClick={() => setView("delete")}>
                  <Icon name="trash" size={18} /> Delete
                </button>
              </>
            ) : (
              <>
                {canRemove && (
                  <button type="button" role="menuitem" className={styles.menuItem} data-danger onClick={() => setView("delete")}>
                    <Icon name="trash" size={18} /> Remove
                  </button>
                )}
                {canDismiss && (
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.menuItem}
                    disabled={busy}
                    onClick={() => run(() => notInterested(post.id), () => (onRemove(post.id), toast("Got it. You’ll see less like this.")))}
                  >
                    <Icon name="close" size={18} /> Not interested
                  </button>
                )}
                <button type="button" role="menuitem" className={styles.menuItem} onClick={() => setView("report")}>
                  <Icon name="flag" size={18} /> Report
                </button>
              </>
            ))}
          {view === "delete" && (
            <div className={styles.confirm}>
              <p>{post.mine ? "Delete this post for everyone?" : "Remove this post from the community for everyone?"}</p>
              <div className={styles.confirmActions}>
                <Button variant="ghost" onClick={() => setView("main")}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  loading={busy}
                  onClick={() => run(() => deletePost(post.id), () => (onRemove(post.id), toast(post.mine ? "Post deleted." : "Post removed.", "success")))}
                >
                  {post.mine ? "Delete" : "Remove"}
                </Button>
              </div>
            </div>
          )}
          {view === "reported" && (
            <div className={styles.confirm}>
              <p>
                <strong>Thanks. We will take a look.</strong>
                <br />
                {`Your report number is ${reference}. The author isn't told who reported it.`}
              </p>
              <div className={styles.confirmActions}>
                <Button variant="secondary" onClick={() => setOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          )}
          {view === "report" && (
            <>
              <p className={styles.menuHead}>Why are you reporting this?</p>
              {REPORT_REASONS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  role="menuitem"
                  className={styles.menuItem}
                  disabled={busy}
                  onClick={() => void report(r.value)}
                >
                  {r.label}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Editor({ post, onDone }: { post: Post; onDone: (post?: Post) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [text, setText] = useState(post.text);
  const [membersOnly, setMembersOnly] = useState(post.visibility === "members");
  const [saving, setSaving] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  // Same as the app: photos can't be changed here, so an edit always keeps some text.
  const empty = !text.trim();
  const visibility = membersOnly ? "members" : "public";
  const unchanged = text.trim() === post.text && visibility === post.visibility;

  const save = async () => {
    setSaving(true);
    try {
      onDone(
        await editPost(post.id, { text: text.trim(), ...(visibility !== post.visibility ? { visibility } : {}) }),
      );
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
      setSaving(false);
    }
  };

  return (
    <div className={styles.editor}>
      <textarea
        ref={field}
        className={styles.editText}
        value={text}
        maxLength={POST_TEXT_MAX}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && !empty && save()}
        aria-label="Post text"
        autoFocus
        rows={3}
      />
      <Mentions field={field} value={text} onChange={setText} />
      {post.communityId && (
        <Switch checked={membersOnly} onChange={setMembersOnly} description="Only people in the community see it.">
          Members only
        </Switch>
      )}
      <div className={styles.editActions}>
        <span className={styles.count}>{`${text.length}/${POST_TEXT_MAX}`}</span>
        <Button variant="ghost" onClick={() => onDone()}>
          Cancel
        </Button>
        <Button onClick={save} loading={saving} disabled={empty || unchanged}>
          Save
        </Button>
      </div>
    </div>
  );
}

/** One post: author, text, photos, and like, comment, share and save. Likes and saves show at once and undo on failure. */
export const PostCard = memo(function PostCard({ post, onChange, onRemove, eager, onComment, canRemove, canAnnounce, canDismiss }: PostCardProps) {
  const me = useMe();
  const toast = useToast();
  const signInFirst = useSignInFirst();
  const onSignedOut = useOnSignedOut();
  const [editing, setEditing] = useState(false);
  const [popping, setPopping] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { author } = post;
  const listing = post.business && listingOf(post.business);
  const seen = useSeen(post.business && !post.mine ? post.id : null);

  const toggle = async (kind: "like" | "save") => {
    if (me === null) return signInFirst();
    if (!me) return;
    const before = post;
    if (kind === "like") {
      const on = !post.likedByMe;
      if (on) setPopping(true);
      onChange({ ...post, likedByMe: on, counts: { ...post.counts, likes: post.counts.likes + (on ? 1 : -1) } });
      try {
        const state = await setLike(post.id, on);
        onChange({ ...before, likedByMe: state.likedByMe, counts: { ...before.counts, likes: state.likes } });
      } catch (err) {
        onChange(before);
        if (!onSignedOut(err)) toast(formError(err).message, "danger");
      }
    } else {
      const on = !post.savedByMe;
      onChange({ ...post, savedByMe: on });
      try {
        await setSave(post.id, on);
        toast(on ? "Saved. Find it under Saved." : "Removed from Saved.");
      } catch (err) {
        onChange(before);
        if (!onSignedOut(err)) toast(formError(err).message, "danger");
      }
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/p/${post.id}`;
    if (navigator.share) {
      await navigator.share({ title: `${author.name} on Ruxstar`, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).then(
      () => toast("Link copied."),
      () => toast(url),
    );
  };

  return (
    <article ref={seen} className={styles.card} aria-labelledby={`post-${post.id}`}>
      <header className={styles.head}>
        <Link href={`/u/${author.username}`} className={styles.author}>
          <Avatar name={author.name} url={author.avatarUrl} size={44} />
          <span className={styles.who}>
            <span className={styles.nameRow}>
              <span id={`post-${post.id}`} className={styles.name}>
                {author.name}
              </span>
              {author.verified && <VerifiedTick size={16} />}
              {post.kind === "business" ? <Tag tone="solid">Store</Tag> : author.vendor ? <Tag>Vendor</Tag> : null}
            </span>
            <span className={styles.meta}>
              @{author.username} ·{" "}
              <time dateTime={post.createdAt} title={exact(post.createdAt)}>
                {ago(post.createdAt)}
              </time>
              {post.editedAt && " · Edited"}
            </span>
          </span>
        </Link>
        {me && <Menu post={post} onEdit={() => setEditing(true)} onChange={onChange} onRemove={onRemove} canRemove={canRemove} canAnnounce={canAnnounce} canDismiss={canDismiss} />}
      </header>

      {post.community && (
        <Link href={`/communities/${post.community.id}`} className={styles.community}>
          <Icon name="users" size={16} /> {post.community.name}
        </Link>
      )}

      {(post.announcement || post.visibility === "members") && (
        <div className={styles.badges}>
          {post.announcement && (
            <Tag tone="solid">
              <Icon name="bell" size={14} /> Announcement
            </Tag>
          )}
          {post.visibility === "members" && (
            <Tag>
              <Icon name="lock" size={14} /> Members only
            </Tag>
          )}
        </div>
      )}

      {editing ? (
        <Editor
          post={post}
          onDone={(updated) => {
            setEditing(false);
            if (updated) onChange(updated);
          }}
        />
      ) : (
        post.text && <PostText text={post.text} className={styles.text} />
      )}

      <PostPhotos photos={post.media} eager={eager} onDoubleLike={() => !post.likedByMe && toggle("like")} />

      {post.business && (
        <div className={styles.business}>
          {listing ? (
            <Link href={listing.href} className={styles.businessName}>
              <Icon name="store" size={18} />
              <span>{post.business.name}</span>
            </Link>
          ) : (
            <span className={styles.businessName}>
              <Icon name="store" size={18} />
              <span>{post.business.name}</span>
            </span>
          )}
          {post.offer ? null : post.business.orderable ? (
            <ButtonLink href={`/b/${post.business.id}/order`} icon={<Icon name="print" size={18} />}>
              Order
            </ButtonLink>
          ) : (
            listing && !post.event && (
              <ButtonLink href={listing.href} variant="secondary">
                {listing.action}
              </ButtonLink>
            )
          )}
        </div>
      )}

      {post.business && post.offer && <OfferLine key={post.offer.id} post={post} offer={post.offer} />}
      {post.business && post.mine && <PostResults postId={post.id} />}

      {post.event && (
        <div className={styles.business}>
          <Link href={`/events/${post.event.id}`} className={styles.businessName}>
            <Icon name="calendar" size={18} />
            <span>{post.event.title}</span>
          </Link>
          {post.event.status === "open" ? (
            <ButtonLink href={`/events/${post.event.id}`}>Get tickets</ButtonLink>
          ) : (
            <Tag tone={post.event.status === "cancelled" ? "danger" : "neutral"}>{EVENT_STATUS[post.event.status]}</Tag>
          )}
        </div>
      )}

      <footer className={styles.actions}>
        <button
          type="button"
          className={styles.action}
          data-on={post.likedByMe || undefined}
          data-tone="like"
          aria-pressed={post.likedByMe}
          aria-label={post.likedByMe ? "Unlike" : "Like"}
          onClick={() => toggle("like")}
        >
          <span className={styles.heart} data-pop={popping || undefined} onAnimationEnd={() => setPopping(false)}>
            <Icon name="heart" filled={post.likedByMe} size={22} />
          </span>
          <span className={styles.num}>{compact(post.counts.likes)}</span>
        </button>
        {onComment ? (
          <button type="button" className={styles.action} aria-label="Comments" onClick={onComment}>
            <Icon name="comment" size={22} />
            <span className={styles.num}>{compact(post.counts.comments)}</span>
          </button>
        ) : (
          <Link href={`/p/${post.id}#comments`} className={styles.action} aria-label={`${post.counts.comments} comments`}>
            <Icon name="comment" size={22} />
            <span className={styles.num}>{compact(post.counts.comments)}</span>
          </Link>
        )}
        <button type="button" className={styles.action} aria-label="Share" aria-haspopup={me ? "dialog" : undefined} onClick={me ? () => setSharing(true) : share}>
          <Icon name="share" size={22} />
        </button>
        {me && <SharePostDialog postId={post.id} open={sharing} onClose={() => setSharing(false)} onShareLink={share} />}
        <span className={styles.spacer} />
        <button
          type="button"
          className={styles.action}
          data-on={post.savedByMe || undefined}
          data-tone="save"
          aria-pressed={post.savedByMe}
          aria-label={post.savedByMe ? "Remove from saved" : "Save"}
          onClick={() => toggle("save")}
        >
          <Icon name="bookmark" filled={post.savedByMe} size={22} />
        </button>
      </footer>
    </article>
  );
});

export function PostSkeleton() {
  return (
    <div className={styles.card} aria-hidden>
      <div className={styles.head}>
        <div className={styles.author}>
          <span className={styles.skelCircle} />
          <span className={styles.who}>
            <span className={styles.skelLine} style={{ width: 140 }} />
            <span className={styles.skelLine} style={{ width: 90 }} />
          </span>
        </div>
      </div>
      <span className={styles.skelLine} style={{ width: "92%" }} />
      <span className={styles.skelBlock} />
    </div>
  );
}
