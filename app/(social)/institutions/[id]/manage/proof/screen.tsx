"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { checkProof, ProofFields, ProofPhotoPicks, type Proof, type ProofErrors } from "@/components/institutions/fields";
import { Empty } from "@/components/social/PostList";
import { useOnSignedOut } from "@/components/social/session";
import { Button, ButtonLink, Icon, Tag, useToast } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { getInstitution, myRep, sendMyProof, type Institution, type MyRep } from "@/lib/api/institutions";
import { institutionHref, manageHref, REP_LABEL } from "@/lib/institutions";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

/** The photos sent before stay unless they are replaced: they have no ids to send back one by one. */
function SentPhotos({ rep, onReplace }: { rep: MyRep; onReplace: () => void }) {
  return (
    <div className={vendor.field}>
      <span className={vendor.label}>Photos of the proof</span>
      {rep.proofPhotos.length > 0 ? (
        <ul className={vendor.photos}>
          {rep.proofPhotos.map((p, i) => (
            <li key={p.url} className={vendor.photo}>
              <img src={p.smaller[0]?.url ?? p.url} alt={`Photo ${i + 1}`} className={styles.proofPhoto} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={vendor.muted}>None sent.</p>
      )}
      <div>
        <Button variant="secondary" icon={<Icon name="camera" size={18} />} onClick={onReplace}>
          {rep.proofPhotos.length > 0 ? "Replace the photos" : "Add photos"}
        </Button>
      </div>
    </div>
  );
}

function ProofForm({ institution, rep }: { institution: Institution; rep: MyRep }) {
  const router = useRouter();
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [proof, setProof] = useState<Proof>({ designation: rep.designation, officialEmail: rep.officialEmail ?? "", proof: rep.proof, photos: [] });
  const [replacing, setReplacing] = useState(false);
  const [errors, setErrors] = useState<ProofErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const key = useRef(newIdempotencyKey());

  const send = async () => {
    const found = checkProof(proof);
    setErrors(found);
    setFailure(null);
    if (Object.values(found).some(Boolean)) return;
    setSaving(true);
    try {
      await sendMyProof(
        institution.id,
        {
          designation: proof.designation.trim(),
          officialEmail: proof.officialEmail.trim() || null,
          proof: proof.proof.trim(),
          ...(replacing ? { proofPhotoIds: proof.photos.map((p) => p.id) } : {}),
        },
        key.current,
      );
      key.current = newIdempotencyKey();
      toast("Sent. Ruxstar will check it and tell you.", "success");
      router.push(institutionHref(institution.id));
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) setFailure(formError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className={`${vendor.card} ${vendor.form}`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <p className={vendor.muted}>{`Show Ruxstar that you speak for ${institution.name}. Only the Ruxstar team sees this.`}</p>
      <ProofFields
        value={proof}
        errors={errors}
        onChange={setProof}
        photos={
          replacing ? (
            <ProofPhotoPicks value={proof.photos} onChange={(photos) => setProof((p) => ({ ...p, photos }))} />
          ) : (
            <SentPhotos rep={rep} onReplace={() => setReplacing(true)} />
          )
        }
      />
      {failure && (
        <p className={vendor.error} role="alert">
          {failure}
        </p>
      )}
      <div className={vendor.actions}>
        <Button type="submit" loading={saving}>
          {rep.status === "rejected" ? "Send to Ruxstar again" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

const SAYS: Record<MyRep["status"], (rep: MyRep) => string> = {
  pending: () => "Ruxstar is checking you. You can change your proof until it decides.",
  rejected: (r) => `Ruxstar didn't verify you${r.reason ? `: ${r.reason}` : "."} Change your proof and send it again.`,
  verified: () => "Ruxstar verified you. You manage the institution's page, students and clubs.",
  revoked: (r) => `Ruxstar took your access away${r.reason ? `: ${r.reason}` : "."} One of its verified representatives can add you again.`,
};

/** Your own place as a representative: Ruxstar's answer, and your proof to change while it waits or after it turns you down. */
export function MyProofScreen({ id }: { id: string }) {
  const institution = useLoad(() => getInstitution(id), id);
  const rep = useLoad(() => myRep(id), id);
  const notRep = rep.error instanceof ApiError && rep.error.code === "NOT_FOUND";
  const error = institution.error ?? (notRep ? null : rep.error);

  if (error && (!institution.data || !rep.data)) {
    return (
      <Failed
        error={error}
        onRetry={() => {
          institution.reload();
          rep.reload();
        }}
      />
    );
  }
  const i = institution.data;
  if (!i || (!rep.data && !notRep)) return <Loading rows={2} />;
  const r = rep.data;

  return (
    <div className={vendor.page}>
      <Back href={institutionHref(id)}>{i.name}</Back>
      <div className={vendor.head}>
        <h1 className={vendor.title}>Your proof</h1>
        {r && <Tag tone={REP_LABEL[r.status].tone}>{REP_LABEL[r.status].label}</Tag>}
      </div>
      {!r ? (
        <Empty title="Not a representative">
          <p>You don&apos;t represent this institution. One of its verified representatives can add you.</p>
        </Empty>
      ) : (
        <>
          <p className={vendor.note} data-tone={r.status === "rejected" || r.status === "revoked" ? "danger" : undefined}>
            <Icon name={r.status === "verified" ? "verified" : r.status === "pending" ? "clock" : "alert"} size={20} />
            <span>{SAYS[r.status](r)}</span>
          </p>
          {r.status === "pending" || r.status === "rejected" ? (
            <ProofForm institution={i} rep={r} />
          ) : (
            r.status === "verified" && (
              <div>
                <ButtonLink href={manageHref(id)} variant="secondary">
                  Manage
                </ButtonLink>
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}
