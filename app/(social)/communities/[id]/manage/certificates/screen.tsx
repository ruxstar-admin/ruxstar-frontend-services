"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CertificateCard } from "@/components/certificates/CertificateCard";
import certificates from "@/components/certificates/certificates.module.css";
import { StudentPicker, type Picked as Person } from "@/components/communities/MemberPicker";
import { PhotoPicks, type Picked } from "@/components/institutions/fields";
import { Managed, NotVerifiedNote } from "@/components/institutions/manage";
import { useOnSignedOut } from "@/components/social/session";
import { usePages } from "@/components/social/use-pages";
import { Button, Icon, Input, Segmented, Tag, useToast } from "@/components/ui";
import { Failed, Loading, TextArea } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import {
  addIssuer,
  CERT_DESCRIPTION_MAX,
  CERT_TITLE_MAX,
  CERT_TITLE_MIN,
  certificateIssuers,
  editIssuer,
  issueCertificate,
  issuedCertificates,
  ISSUER_NAME_MAX,
  ISSUER_NAME_MIN,
  REVOKE_REASON_MAX,
  REVOKE_REASON_MIN,
  revokeCertificate,
  type CertificateIssuer,
  type CertificateStatus,
  type RepCertificate,
} from "@/lib/api/colleges";
import type { Institution } from "@/lib/api/institutions";
import { exact, istDate } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

const LOGO_SIDE = 512;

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
      {issuer && <p className={vendor.faint}>Certificates already issued keep the name they were issued under.</p>}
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
      <p className={vendor.faint}>Who a certificate is from, like a department or a club. Their name and logo go on it.</p>
      {issuers.length === 0 && editing !== "new" && <p className={vendor.muted}>No issuers yet. Add one to start issuing certificates.</p>}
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
            toast(`${saved.name} can issue certificates now.`, "success");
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

function IssueForm({ institution, issuers, onIssued }: { institution: Institution; issuers: CertificateIssuer[]; onIssued: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const today = istDate();
  const [issuerId, setIssuerId] = useState(issuers.length === 1 ? issuers[0]!.id : "");
  const [student, setStudent] = useState<Person[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [issuedOn, setIssuedOn] = useState(today);
  const [file, setFile] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);
  const chosen = student[0];
  const ready =
    !!issuerId && !!chosen && title.trim().length >= CERT_TITLE_MIN && /^\d{4}-\d{2}-\d{2}$/.test(issuedOn) && issuedOn <= today && institution.status === "verified";

  const issue = async () => {
    if (!chosen) return;
    setBusy(true);
    try {
      await issueCertificate(institution.id, {
        issuerId,
        userId: chosen.id,
        title: title.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        issuedOn,
        ...(file[0] ? { fileId: file[0].id } : {}),
      });
      onIssued();
      toast(`Issued to ${chosen.name}. They were told, and choose whether it shows on their profile.`, "success");
      setStudent([]);
      setTitle("");
      setDescription("");
      setFile([]);
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={vendor.form} aria-labelledby="issue">
      <h2 id="issue" className={certificates.sectionTitle}>
        Issue a certificate
      </h2>
      {issuers.length === 0 ? (
        <p className={vendor.muted}>Add an issuer first.</p>
      ) : (
        <div className={`${vendor.card} ${vendor.form}`}>
          <div className={vendor.field}>
            <span className={vendor.label}>From</span>
            <div className={vendor.chips}>
              {issuers.map((i) => (
                <button key={i.id} type="button" className={vendor.chip} aria-pressed={issuerId === i.id} onClick={() => setIssuerId(i.id)}>
                  {i.name}
                </button>
              ))}
            </div>
          </div>
          <div className={vendor.field}>
            <span className={vendor.label}>To (a student, or a former one)</span>
            {chosen ? (
              <div className={vendor.row}>
                <span className={vendor.rowText}>
                  <span className={vendor.rowTitle}>{chosen.name}</span>
                  {chosen.username && <span className={vendor.muted}>@{chosen.username}</span>}
                </span>
                <Button variant="ghost" onClick={() => setStudent([])}>
                  Change
                </Button>
              </div>
            ) : (
              <StudentPicker institutionId={institution.id} status="all" picked={student} max={1} onChange={setStudent} />
            )}
          </div>
          <Input
            label="Title"
            value={title}
            maxLength={CERT_TITLE_MAX}
            placeholder="Winner, Hackathon 2026"
            onChange={(e) => setTitle(e.target.value)}
          />
          <TextArea
            label="Details (optional)"
            value={description}
            max={CERT_DESCRIPTION_MAX}
            placeholder="What it was for, in a line or two."
            onChange={setDescription}
          />
          <Input label="Issued on" type="date" value={issuedOn} max={today} onChange={(e) => setIssuedOn(e.target.value)} />
          <PhotoPicks
            label="Picture of the certificate (optional)"
            photos={file}
            max={1}
            side={2000}
            hint="A photo or scan, JPG or PNG. PDFs aren't taken."
            onChange={setFile}
          />
          <div className={vendor.actions}>
            <Button loading={busy} disabled={!ready} onClick={() => void issue()}>
              Issue
            </Button>
          </div>
          <p className={vendor.faint}>It gets a credential ID anyone can check. The student is told, and it stays off their profile until they show it.</p>
        </div>
      )}
    </section>
  );
}

function Revoke({ institutionId, c, onRevoked }: { institutionId: string; c: RepCertificate; onRevoked: (c: RepCertificate) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const short = reason.trim().length < REVOKE_REASON_MIN;

  const revoke = async () => {
    setBusy(true);
    try {
      onRevoked(await revokeCertificate(institutionId, c.id, reason.trim()));
      toast(`Revoked. ${c.student.name} was told.`, "success");
    } catch (err) {
      if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  if (!asking) {
    return (
      <div className={vendor.actions}>
        <Button variant="ghost" onClick={() => setAsking(true)}>
          Revoke
        </Button>
      </div>
    );
  }
  return (
    <div className={vendor.form}>
      <TextArea
        label="Why? (the student sees it)"
        value={reason}
        max={REVOKE_REASON_MAX}
        placeholder="For example: issued by mistake."
        error={reason.trim() && short ? `At least ${REVOKE_REASON_MIN} characters.` : undefined}
        onChange={setReason}
      />
      <p className={vendor.faint}>It leaves their profile and checks of its credential ID say it was revoked. This can&apos;t be undone.</p>
      <div className={vendor.actions}>
        <Button variant="danger" loading={busy} disabled={short} onClick={() => void revoke()}>
          Revoke
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => setAsking(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function IssuedList({ institution, filter }: { institution: Institution; filter: Filter }) {
  const onSignedOut = useOnSignedOut();
  const load = useCallback(
    (cursor?: string) => issuedCertificates(institution.id, filter === "all" ? {} : { status: filter }, cursor),
    [institution.id, filter],
  );
  const { items, setItems, loading, loadingMore, hasMore, error, more, reload } = usePages(load);
  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) return <Loading rows={2} />;
  if (error && items.length === 0) return <Failed error={error} onRetry={reload} />;
  if (items.length === 0) return <p className={vendor.muted}>{filter === "revoked" ? "None revoked." : "No certificates issued yet."}</p>;
  return (
    <>
      <ul className={certificates.list}>
        {items.map((c) => (
          <li key={c.id}>
            <CertificateCard
              c={c}
              tag={c.status === "revoked" ? <Tag tone="danger">Revoked</Tag> : !c.shown ? <Tag>Not on their profile</Tag> : undefined}
            >
              <p className={vendor.muted}>
                {"To "}
                <Link href={`/u/${c.student.username ?? c.student.id}`}>{c.student.name}</Link>
                {c.status === "revoked" && c.revokedAt && ` · revoked ${exact(c.revokedAt)}${c.revokeReason ? `: ${c.revokeReason}` : ""}`}
              </p>
              {c.status === "valid" && institution.status === "verified" && (
                <Revoke
                  institutionId={institution.id}
                  c={c}
                  onRevoked={(next) => setItems((all) => (filter === "valid" ? all.filter((x) => x.id !== next.id) : all.map((x) => (x.id === next.id ? next : x))))}
                />
              )}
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
    </>
  );
}

function Certificates({ institution }: { institution: Institution }) {
  const { data: issuers, error, reload, setData } = useLoad(() => certificateIssuers(institution.id), institution.id);
  const [filter, setFilter] = useState<Filter>("all");
  const [issued, setIssued] = useState(0);

  if (error && !issuers) return <Failed error={error} onRetry={reload} />;
  if (!issuers) return <Loading rows={3} />;
  return (
    <>
      <Issuers institution={institution} issuers={issuers} onChanged={setData} />
      <IssueForm institution={institution} issuers={issuers} onIssued={() => setIssued((n) => n + 1)} />
      <section className={vendor.form} aria-labelledby="issued">
        <h2 id="issued" className={certificates.sectionTitle}>
          Issued
        </h2>
        <Segmented label="Show" options={FILTERS} value={filter} onChange={setFilter} />
        <IssuedList key={`${filter}:${issued}`} institution={institution} filter={filter} />
      </section>
    </>
  );
}

/** Certificates the college issues its students: who they are from, issuing one, and revoking one. */
export function CertificatesScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <h1 className={vendor.title}>Certificates</h1>
          <NotVerifiedNote institution={i} />
          <Certificates institution={i} />
        </>
      )}
    </Managed>
  );
}
