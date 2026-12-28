"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CertificateCard } from "@/components/certificates/CertificateCard";
import certificates from "@/components/certificates/certificates.module.css";
import { PhotoPicks, type Picked } from "@/components/institutions/fields";
import { Managed, NotVerifiedNote } from "@/components/institutions/manage";
import { PassportDialog } from "@/components/passport/views";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Icon, Input, Segmented, Tag, useToast } from "@/components/ui";
import { Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import {
  addIssuer,
  certificateIssuers,
  editIssuer,
  issuedCertificates,
  ISSUER_NAME_MAX,
  ISSUER_NAME_MIN,
  type CertificateIssuer,
  type CertificateStatus,
  type RecordKind,
} from "@/lib/api/colleges";
import type { Institution } from "@/lib/api/institutions";
import { exact } from "@/lib/time";
import { KINDS } from "@/lib/records";
import { BulkForm } from "./bulk";
import { IssueForm } from "./issue";
import { RepRecord } from "./record";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

const LOGO_SIDE = 512;

const WAYS = [
  { value: "one", label: "One student" },
  { value: "many", label: "Many from a list" },
] as const;

type Filter = CertificateStatus | "all";
const FILTERS = [
  { value: "all", label: "All" },
  { value: "valid", label: "Valid" },
  { value: "revoked", label: "Revoked" },
] as const;

function IssuerForm({
  institutionId,
  issuer,
  onSaved,
  onCancel,
}: {
  institutionId: string;
  issuer?: CertificateIssuer;
  onSaved: (issuer: CertificateIssuer) => void;
  onCancel: () => void;
}) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [name, setName] = useState(issuer?.name ?? "");
  const [logo, setLogo] = useState<Picked[]>(issuer?.logo ? [{ id: "kept", url: issuer.logo.url }] : []);
  const [busy, setBusy] = useState(false);
  const short = name.trim().length < ISSUER_NAME_MIN;

  const save = async () => {
    setBusy(true);
    try {
      const logoId = logo[0]?.id;
      if (issuer) {
        const body: { name?: string; logoId?: string | null } = {};
        if (name.trim() !== issuer.name) body.name = name.trim();
        if (logoId !== "kept" && (logoId || issuer.logo)) body.logoId = logoId ?? null;
        onSaved(Object.keys(body).length ? await editIssuer(institutionId, issuer.id, body) : issuer);
      } else {
        onSaved(await addIssuer(institutionId, { name: name.trim(), ...(logoId ? { logoId } : {}) }));
      }
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${vendor.card} ${vendor.form}`}>
      <Input
        label="Name"
        value={name}
        maxLength={ISSUER_NAME_MAX}
        placeholder="Department of CSE, or Coding Club"
        onChange={(e) => setName(e.target.value)}
      />
      <PhotoPicks label="Logo (optional)" photos={logo} max={1} side={LOGO_SIDE} aspect={1} onChange={setLogo} />
      {issuer && <p className={vendor.faint}>Records already issued keep the name they were issued under.</p>}
      <div className={vendor.actions}>
        <Button loading={busy} disabled={short} onClick={() => void save()}>
          {issuer ? "Save" : "Add issuer"}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function Issuers({ institution, issuers, onChanged }: { institution: Institution; issuers: CertificateIssuer[]; onChanged: (list: CertificateIssuer[]) => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const open = institution.status === "verified";

  return (
    <section className={vendor.form} aria-labelledby="issuers">
      <h2 id="issuers" className={certificates.sectionTitle}>
        Issuers
      </h2>
      <p className={vendor.faint}>Who a record is from, like a department or a club. Their name and logo go on it.</p>
      {issuers.length === 0 && editing !== "new" && <p className={vendor.muted}>No issuers yet. Add one to start issuing records.</p>}
      <ul className={styles.list}>
        {issuers.map((issuer) =>
          editing === issuer.id ? (
            <li key={issuer.id}>
              <IssuerForm
                institutionId={institution.id}
                issuer={issuer}
                onCancel={() => setEditing(null)}
                onSaved={(saved) => {
                  onChanged(issuers.map((x) => (x.id === saved.id ? saved : x)));
                  setEditing(null);
                  toast("Saved.", "success");
                }}
              />
            </li>
          ) : (
            <li key={issuer.id} className={vendor.row}>
              <span className={certificates.logo} aria-hidden>
                {issuer.logo ? <img src={issuer.logo.url} alt="" /> : <Icon name="school" size={20} />}
              </span>
              <span className={vendor.rowText}>
                <span className={vendor.rowTitle}>{issuer.name}</span>
              </span>
              <Button variant="ghost" disabled={!open || editing !== null} onClick={() => setEditing(issuer.id)}>
                Edit
              </Button>
            </li>
          ),
        )}
      </ul>
      {editing === "new" ? (
        <IssuerForm
          institutionId={institution.id}
          onCancel={() => setEditing(null)}
          onSaved={(saved) => {
            onChanged([...issuers, saved]);
            setEditing(null);
            toast(`${saved.name} can issue records now.`, "success");
          }}
        />
      ) : (
        <div>
          <Button variant="secondary" icon={<Icon name="plus" size={18} />} disabled={!open || editing !== null} onClick={() => setEditing("new")}>
            Add an issuer
          </Button>
        </div>
      )}
    </section>
  );
}

function IssuedList({ institution, status, kind }: { institution: Institution; status: Filter; kind: RecordKind | "all" }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback(
    (cursor?: string) => issuedCertificates(institution.id, { ...(status === "all" ? {} : { status }), ...(kind === "all" ? {} : { kind }) }, cursor),
    [institution.id, status, kind],
  );
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(load);
  const [open, setOpen] = useState<string | null>(null);
  const record = items.find((c) => c.id === open);
  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={2} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={vendor.muted}>{status === "revoked" ? "None revoked." : "Nothing issued yet."}</p>;
  return (
    <>
      <ul className={certificates.list}>
        {items.map((c) => (
          <li key={c.id}>
            <CertificateCard
              c={c}
              tag={c.status === "revoked" ? <Tag tone="danger">Revoked</Tag> : c.version > 1 ? <Tag>{`Version ${c.version}`}</Tag> : undefined}
            >
              <div className={vendor.spread}>
                <p className={vendor.muted}>
                  {"To "}
                  <Link href={`/u/${c.student.username ?? c.student.id}`}>{c.student.name}</Link>
                  {c.status === "revoked"
                    ? ` · revoked${c.revokedAt ? ` ${exact(c.revokedAt)}` : ""}${c.revokeReason ? `: ${c.revokeReason}` : ""}`
                    : ` · delivered ${exact(c.createdAt)} · ${c.shown ? "on their profile" : "private"}`}
                </p>
                <Button variant="ghost" onClick={() => setOpen(c.id)}>
                  Open
                </Button>
              </div>
            </CertificateCard>
          </li>
        ))}
      </ul>
      {hasMore && (
        <div>
          <Button variant="secondary" loading={loadingMore} onClick={more}>
            Show more
          </Button>
        </div>
      )}
      {record && (
        <PassportDialog title="Record" keepOpen onClose={() => setOpen(null)}>
          <RepRecord
            institution={institution}
            record={record}
            onChanged={(next) => setItems((all) => (status === "valid" && next.status === "revoked" ? all.filter((x) => x.id !== next.id) : all.map((x) => (x.id === next.id ? next : x))))}
          />
        </PassportDialog>
      )}
    </>
  );
}

function Certificates({ institution }: { institution: Institution }) {
  const { data: issuers, error, reload, setData } = useLoad(() => certificateIssuers(institution.id), institution.id);
  const [filter, setFilter] = useState<Filter>("all");
  const [kind, setKind] = useState<RecordKind | "all">("all");
  const [way, setWay] = useState<"one" | "many">("one");
  const [issued, setIssued] = useState(0);

  if (error && !issuers) return <Failed error={error} onRetry={reload} />;
  if (!issuers) return <Loading rows={3} />;
  return (
    <>
      <Issuers institution={institution} issuers={issuers} onChanged={setData} />
      <section className={vendor.form} aria-labelledby="issue">
        <h2 id="issue" className={certificates.sectionTitle}>
          Issue records
        </h2>
        {issuers.length === 0 ? (
          <p className={vendor.muted}>Add an issuer first.</p>
        ) : (
          <>
            <Segmented label="How many" options={WAYS} value={way} onChange={setWay} />
            {way === "one" ? (
              <IssueForm institution={institution} issuers={issuers} onIssued={() => setIssued((n) => n + 1)} />
            ) : (
              <BulkForm institution={institution} issuers={issuers} onIssued={() => setIssued((n) => n + 1)} />
            )}
          </>
        )}
      </section>
      <section className={vendor.form} aria-labelledby="issued">
        <h2 id="issued" className={certificates.sectionTitle}>
          Issued
        </h2>
        <Segmented label="Show" options={FILTERS} value={filter} onChange={setFilter} />
        <div className={vendor.chips} role="group" aria-label="Type">
          <button type="button" className={vendor.chip} aria-pressed={kind === "all"} onClick={() => setKind("all")}>
            Every type
          </button>
          {KINDS.map((k) => (
            <button key={k.value} type="button" className={vendor.chip} aria-pressed={kind === k.value} onClick={() => setKind(k.value)}>
              {k.label}
            </button>
          ))}
        </div>
        <IssuedList key={`${filter}:${kind}:${issued}`} institution={institution} status={filter} kind={kind} />
      </section>
    </>
  );
}

/** Records the college issues its students: who they are from, issuing one or many, correcting and revoking. */
export function CertificatesScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <h1 className={vendor.title}>Certificates and records</h1>
          <NotVerifiedNote institution={i} />
          <Certificates institution={i} />
        </>
      )}
    </Managed>
  );
}
