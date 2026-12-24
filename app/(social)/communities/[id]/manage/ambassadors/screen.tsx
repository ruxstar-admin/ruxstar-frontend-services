"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Managed, NotVerifiedNote } from "@/components/institutions/manage";
import { Avatar } from "@/components/profile/Avatar";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Segmented, Tag, useToast } from "@/components/ui";
import { Failed, Loading } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { AMBASSADOR_STATUS, ambassadorApplications, endorseAmbassador, POSITION_LABEL, type AmbassadorApplication, type AmbassadorStatus } from "@/lib/api/colleges";
import type { Institution } from "@/lib/api/institutions";
import { ago, exact } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

const FILTERS = [
  { value: "applied", label: "Waiting" },
  { value: "approved", label: "Ambassadors" },
  { value: "rejected", label: "Turned down" },
  { value: "removed", label: "Removed" },
] as const satisfies readonly { value: AmbassadorStatus; label: string }[];
type Filter = (typeof FILTERS)[number]["value"];

function Application({ institution, application: a, onChange }: { institution: Institution; application: AmbassadorApplication; onChange: (a: AmbassadorApplication) => void }) {
  const me = useMe();
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [busy, setBusy] = useState(false);
  const backed = a.endorsements.some((e) => e.user.id === me?.id);
  const status = AMBASSADOR_STATUS[a.status];

  const endorse = async () => {
    setBusy(true);
    try {
      onChange(await endorseAmbassador(institution.id, a.id));
      toast(`You back ${a.user.name}. Ruxstar sees it when deciding.`, "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={vendor.card}>
      <div className={vendor.row}>
        <Avatar name={a.user.name} url={a.user.avatarUrl} size={44} />
        <span className={vendor.rowText}>
          <Link href={`/u/${a.user.username ?? a.user.id}`} className={vendor.rowTitle}>
            {a.user.name}
          </Link>
          <span className={vendor.muted} title={exact(a.createdAt)}>
            {`${POSITION_LABEL[a.position]} · applied ${ago(a.createdAt)}`}
          </span>
        </span>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>
      <p className={styles.about}>{a.pitch}</p>
      {a.endorsements.length > 0 && <p className={vendor.faint}>{`Backed by ${a.endorsements.map((e) => e.user.name).join(", ")}`}</p>}
      {a.reason && <p className={vendor.faint}>{`Ruxstar's reason: ${a.reason}`}</p>}
      {a.status === "applied" && (
        <div className={vendor.actions}>
          {backed ? (
            <span className={vendor.muted}>You back this application.</span>
          ) : (
            <Button variant="secondary" loading={busy} disabled={institution.status !== "verified"} onClick={() => void endorse()}>
              Back them
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function Applications({ institution, filter }: { institution: Institution; filter: Filter }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback((cursor?: string) => ambassadorApplications(institution.id, filter, cursor), [institution.id, filter]);
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(load);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={2} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) {
    return <p className={vendor.muted}>{filter === "applied" ? "No one is waiting. Students who apply show up here, and you hear about each one." : "None here."}</p>;
  }
  return (
    <>
      <ul className={styles.list}>
        {items.map((a) => (
          <Application key={a.id} institution={institution} application={a} onChange={(next) => setItems((list) => list.map((x) => (x.id === next.id ? next : x)))} />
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

function Ambassadors({ institution }: { institution: Institution }) {
  const [filter, setFilter] = useState<Filter>("applied");
  return (
    <>
      <Segmented label="Show" options={FILTERS} value={filter} onChange={setFilter} />
      <Applications key={filter} institution={institution} filter={filter} />
    </>
  );
}

/** Students applying to be the college's campus ambassadors: back the ones you trust; Ruxstar decides. */
export function AmbassadorsScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <h1 className={vendor.title}>Campus ambassadors</h1>
          <NotVerifiedNote institution={i} />
          <p className={vendor.faint}>
            Linked students apply for one position each: campus lead, community lead, content creator, business lead or event lead. Back the
            ones you trust; Ruxstar approves or turns them down. Event leads and content creators can post in the college community and run
            its events.
          </p>
          <Ambassadors institution={i} />
        </>
      )}
    </Managed>
  );
}
