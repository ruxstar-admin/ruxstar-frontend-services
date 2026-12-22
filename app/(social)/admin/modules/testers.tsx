"use client";

import { useEffect, useId, useState } from "react";
import { useCan } from "@/components/admin/AdminFrame";
import { Failed, Rows, styles } from "@/components/admin/parts";
import { useUserSearch } from "@/components/admin/people";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Card, Icon, Input, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { withActionKey } from "@/lib/api/client";
import { addModuleTester, moduleTesters, removeModuleTester, type ModuleName, type ModuleTester, type UserRow } from "@/lib/api/admin";
import { ago } from "@/lib/time";
import { MODULE_LABEL } from "./labels";

/** Lists longer than this get a filter box. */
const FILTER_FROM = 5;

const nameOf = (u: { name: string; username: string }) => u.name || `@${u.username}`;

/** Why someone found in the people search can't be added, or null when they can. Staff and admins already can use it. */
function testerBlock(person: UserRow, testers: readonly ModuleTester[]): string | null {
  if (testers.some((t) => t.user.id === person.id)) return "Already a tester";
  if (person.roles.admin) return "Admin";
  if (person.roles.ruxstarStaff) return "Staff";
  return null;
}

/** Find the person to add. Testers, staff and admins are shown but can't be picked. */
function AddTester({
  testers,
  busy,
  onPick,
  onCancel,
}: {
  testers: ModuleTester[];
  busy: string | null;
  onPick: (person: UserRow) => void;
  onCancel: () => void;
}) {
  const canSearch = useCan("users.view");
  const [text, setText] = useState("");
  const { results, searching, error } = useUserSearch(canSearch ? text : "", "active");
  const note = error
    ? formError(error).message
    : searching && !results
      ? "Searching…"
      : results?.length === 0
        ? "Nobody matches that."
        : results
          ? `${results.length === 1 ? "1 person" : `${results.length} people`} found.`
          : "";

  return (
    <Card as="section" padding="lg" className={styles.page}>
      <div className={styles.groupHead}>
        <h3 className={styles.subtitle}>Add a tester</h3>
        <Button variant="ghost" onClick={onCancel} disabled={busy !== null}>
          Cancel
        </Button>
      </div>
      {canSearch ? (
        <>
          <Input
            label="Search people"
            hint="Phone number, @username or name. They need a Ruxstar account. Staff and admins can already use it."
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
            autoComplete="off"
          />
          <p className={styles.muted} role="status" aria-live="polite">
            {note}
          </p>
          {results && results.length > 0 && (
            <ul className={styles.list} aria-label="Search results" aria-busy={searching || undefined}>
              {results.map((u) => {
                const tag = testerBlock(u, testers);
                const who = (
                  <>
                    <Avatar name={u.name || u.username} url={u.avatarUrl} size={40} />
                    <span className={styles.whoRow}>
                      <span className={styles.name}>{u.name || "No name"}</span>
                      <span className={`${styles.muted} ${styles.line}`}>
                        @{u.username} · {u.phone}
                      </span>
                    </span>
                  </>
                );
                return (
                  <li key={u.id} className={styles.item}>
                    {tag ? (
                      <div className={styles.row} data-disabled>
                        {who}
                        <Tag>{tag}</Tag>
                      </div>
                    ) : (
                      <button type="button" className={styles.row} disabled={busy !== null} onClick={() => onPick(u)}>
                        {who}
                        <Icon name="plus" size={20} className={styles.chevron} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <p className={styles.muted}>Finding people needs access to People. Ask an admin to add the tester, or for that access.</p>
      )}
    </Card>
  );
}

/** Who can use a module while it's switched off, besides Ruxstar staff; those who manage modules add and remove them. Same as the app. */
export function ModuleTesters({ module, live }: { module: ModuleName; live: boolean }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("modules.manage");
  const filterId = useId();
  const label = MODULE_LABEL[module];
  const [testers, setTesters] = useState<ModuleTester[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  /** The person being added or removed. */
  const [busy, setBusy] = useState<string | null>(null);
  const [find, setFind] = useState("");
  const needle = find.trim().toLowerCase().replace(/^@/, "");
  const shown = needle
    ? (testers ?? []).filter((t) => [t.user.name, t.user.username, t.user.phone].some((s) => s?.toLowerCase().includes(needle)))
    : (testers ?? []);

  useEffect(() => {
    let alive = true;
    moduleTesters(module).then(
      (list) => alive && setTesters(list),
      (err) => alive && !onSignedOut(err) && setError(err),
    );
    return () => {
      alive = false;
    };
  }, [module, attempt, onSignedOut]);

  async function change(action: "add" | "remove", userId: string, message: string) {
    setBusy(userId);
    try {
      setTesters(
        await withActionKey(`module-tester-${action}`, { module, userId }, (key) =>
          action === "add" ? addModuleTester(module, userId, key) : removeModuleTester(module, userId, key),
        ),
      );
      toast(message, "success");
      return true;
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
      return false;
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card as="section" padding="lg" className={styles.page} aria-labelledby="module-testers">
      <div className={styles.groupHead}>
        <h2 id="module-testers" className={styles.subtitle}>
          Testers
        </h2>
        {canManage && testers && !adding && (
          <Button variant="secondary" onClick={() => setAdding(true)} icon={<Icon name="plus" size={18} />}>
            Add a tester
          </Button>
        )}
      </div>
      <p className={styles.muted}>
        While {label} is switched off, its testers and Ruxstar staff can still use it, so it can be tried on production before it opens.
        {live && " It's live for everyone now, so this list matters only once it's off."}
      </p>
      {canManage && adding && testers && (
        <AddTester
          testers={testers}
          busy={busy}
          onCancel={() => setAdding(false)}
          onPick={(person) => void change("add", person.id, `${nameOf(person)} can use ${label} while it's off.`).then((ok) => ok && setAdding(false))}
        />
      )}
      {error ? (
        <Failed
          error={error}
          onRetry={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
      ) : !testers ? (
        <Rows count={2} />
      ) : testers.length === 0 ? (
        <p className={styles.empty}>No testers yet. Only Ruxstar staff can use it while it&apos;s off.</p>
      ) : (
        <>
          {testers.length > FILTER_FROM && (
            <div className={styles.filters}>
              <div className={styles.filter}>
                <label className={styles.filterLabel} htmlFor={filterId}>
                  Filter testers
                </label>
                <input
                  id={filterId}
                  type="search"
                  className={`${styles.filterControl} ${styles.filterSearch}`}
                  placeholder="Name, @username or phone"
                  value={find}
                  onChange={(e) => setFind(e.target.value)}
                  autoComplete="off"
                />
              </div>
            </div>
          )}
          {shown.length === 0 ? (
            <p className={styles.empty}>No tester matches that.</p>
          ) : (
            <ul className={styles.list}>
              {shown.map((t) => (
                <li key={t.user.id} className={styles.item}>
                  <div className={styles.row}>
                    <Avatar name={t.user.name || t.user.username} url={t.user.avatarUrl} size={40} />
                    <span className={styles.whoRow}>
                      <span className={styles.name}>{t.user.name || "No name"}</span>
                      <span className={`${styles.muted} ${styles.line}`}>
                        @{t.user.username} · added {ago(t.addedAt)}
                      </span>
                    </span>
                    {canManage && removing !== t.user.id && (
                      <Button variant="ghost" disabled={busy !== null} onClick={() => setRemoving(t.user.id)}>
                        Remove
                      </Button>
                    )}
                  </div>
                  {removing === t.user.id && (
                    <div className={styles.note}>
                      <span className={styles.whoRow}>
                        <strong>Remove {nameOf(t.user)} from testers?</strong>
                        <span className={styles.muted}>
                          {live
                            ? `${label} is live, so nothing changes for them until it's switched off. What they booked or set up stays as it is.`
                            : `They lose access to ${label} within a few seconds. What they booked or set up stays as it is.`}
                        </span>
                      </span>
                      <div className={styles.actions}>
                        <Button variant="ghost" disabled={busy === t.user.id} onClick={() => setRemoving(null)}>
                          Cancel
                        </Button>
                        <Button
                          variant="danger"
                          loading={busy === t.user.id}
                          onClick={() =>
                            void change("remove", t.user.id, `${nameOf(t.user)} is no longer a tester.`).then((ok) => ok && setRemoving(null))
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
