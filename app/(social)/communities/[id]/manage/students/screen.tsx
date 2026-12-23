"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Managed } from "@/components/institutions/manage";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, useToast } from "@/components/ui";
import { Failed, Loading } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { institutionStudents, removeStudent, type Institution, type StudentLink } from "@/lib/api/institutions";
import { plural, studentDetails } from "@/lib/institutions";
import { ago, exact } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

function Student({ institution, link, onRemoved }: { institution: Institution; link: StudentLink; onRemoved: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());
  const since = link.startAt ?? link.requestedAt;

  const remove = async () => {
    setBusy(true);
    try {
      await removeStudent(institution.id, link.user.id, key.current);
      key.current = newIdempotencyKey();
      onRemoved();
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={vendor.card}>
      <div className={vendor.row}>
        <Avatar name={link.user.name} url={link.user.avatarUrl} size={44} />
        <span className={vendor.rowText}>
          <Link href={`/u/${link.user.username ?? link.user.id}`} className={vendor.rowTitle}>
            {link.user.name}
          </Link>
          <span className={vendor.muted} title={exact(since)}>
            {[studentDetails(link), `linked ${ago(since)}`].filter(Boolean).join(" · ")}
          </span>
        </span>
        {!asking && (
          <Button variant="ghost" onClick={() => setAsking(true)}>
            Remove
          </Button>
        )}
      </div>
      {asking && (
        <div className={vendor.form}>
          <p className={vendor.muted}>{`Remove ${link.user.name}? They stop being linked to ${institution.name} and leave its clubs. Their purchases from now on earn no share.`}</p>
          <div className={vendor.actions}>
            <Button variant="danger" loading={busy} onClick={() => void remove()}>
              Remove
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setAsking(false)}>
              Keep them
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

function Students({ institution }: { institution: Institution }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => institutionStudents(institution.id, cursor), [institution.id]);
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={3} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={vendor.muted}>No linked students yet. Students ask to join from the institution&apos;s page.</p>;
  return (
    <>
      <ul className={styles.list}>
        {items.map((link) => (
          <Student
            key={link.id}
            institution={institution}
            link={link}
            onRemoved={() => {
              toast(`${link.user.name} is no longer linked.`, "success");
              setItems((list) => list.filter((x) => x.id !== link.id));
            }}
          />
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

/** The institution's linked students, newest first, and removing one. */
export function StudentsScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <div className={vendor.head}>
            <h1 className={vendor.title}>Students</h1>
            <span className={vendor.muted}>{plural(i.studentCount, "linked student")}</span>
          </div>
          <Students institution={i} />
        </>
      )}
    </Managed>
  );
}
