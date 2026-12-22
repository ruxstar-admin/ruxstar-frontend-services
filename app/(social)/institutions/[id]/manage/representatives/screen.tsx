"use client";

import { useMemo, useRef, useState } from "react";
import { checkProof, NO_PROOF, proofBody, ProofFields, type Proof, type ProofErrors } from "@/components/institutions/fields";
import { Managed, NotVerifiedNote } from "@/components/institutions/manage";
import { Avatar } from "@/components/profile/Avatar";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { PersonSearch } from "@/components/team/PersonSearch";
import { Button, Tag, useToast } from "@/components/ui";
import { Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError, type PublicProfile } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { addRep, institutionReps, type Institution, type Rep } from "@/lib/api/institutions";
import { REP_LABEL } from "@/lib/institutions";
import { ago } from "@/lib/time";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/institutions/institutions.module.css";

const WORDS = {
  find: "Who to add",
  picked: "Adding",
  note: "They get a notification, and Ruxstar checks them before they can manage anything.",
  taken: "Already one",
};

function AddRep({ institution, reps, onAdded, onCancel }: { institution: Institution; reps: Rep[]; onAdded: (rep: Rep) => void; onCancel: () => void }) {
  const me = useMe();
  const onSignedOut = useOnSignedOut();
  const [person, setPerson] = useState<PublicProfile | null>(null);
  const [proof, setProof] = useState<Proof>(NO_PROOF);
  const [errors, setErrors] = useState<ProofErrors>({});
  const [personError, setPersonError] = useState<string | undefined>();
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const key = useRef(newIdempotencyKey());
  const taken = useMemo(
    () => new Set([...reps.filter((r) => r.status === "pending" || r.status === "verified").map((r) => r.user.id), ...(me ? [me.id] : [])]),
    [reps, me],
  );

  const save = async () => {
    const found = checkProof(proof);
    setErrors(found);
    setPersonError(person ? undefined : "Pick who to add.");
    setFailure(null);
    if (!person || Object.values(found).some(Boolean)) return;
    setSaving(true);
    try {
      const rep = await addRep(institution.id, { userId: person.id, ...proofBody(proof) }, key.current);
      key.current = newIdempotencyKey();
      onAdded(rep);
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (onSignedOut(err)) return;
      const problem = formError(err);
      if (problem.field === "userId") setPersonError(problem.message);
      else setFailure(problem.message);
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
        void save();
      }}
    >
      <h2 className={vendor.section}>Add a representative</h2>
      <PersonSearch
        picked={person}
        taken={taken}
        error={personError}
        words={WORDS}
        onPick={(p) => {
          setPerson(p);
          setPersonError(undefined);
        }}
      />
      <ProofFields value={proof} errors={errors} onChange={setProof} whose="their" />
      {failure && (
        <p className={vendor.error} role="alert">
          {failure}
        </p>
      )}
      <div className={vendor.actions}>
        <Button type="submit" loading={saving}>
          Send to Ruxstar
        </Button>
        <Button variant="ghost" disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Reps({ institution }: { institution: Institution }) {
  const toast = useToast();
  const { data, error, reload, setData } = useLoad(() => institutionReps(institution.id), institution.id);
  const [adding, setAdding] = useState(false);
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading rows={2} />;
  return (
    <>
      <ul className={styles.list}>
        {data.map((r) => (
          <li key={r.id} className={vendor.card}>
            <div className={vendor.row}>
              <Avatar name={r.user.name} url={r.user.avatarUrl} size={44} />
              <span className={vendor.rowText}>
                <span className={vendor.rowTitle}>{r.user.name}</span>
                <span className={vendor.muted}>{[r.designation, r.officialEmail, `added ${ago(r.createdAt)}`].filter(Boolean).join(" · ")}</span>
              </span>
              <Tag tone={REP_LABEL[r.status].tone}>{REP_LABEL[r.status].label}</Tag>
            </div>
            {r.reason && r.status !== "verified" && <p className={vendor.muted}>{`Ruxstar: ${r.reason}`}</p>}
          </li>
        ))}
      </ul>
      {adding ? (
        <AddRep
          institution={institution}
          reps={data}
          onCancel={() => setAdding(false)}
          onAdded={(rep) => {
            setData((list) => (list?.some((r) => r.id === rep.id) ? list.map((r) => (r.id === rep.id ? rep : r)) : [...(list ?? []), rep]));
            setAdding(false);
            toast(`${rep.user.name} is added. Ruxstar will check them.`, "success");
          }}
        />
      ) : (
        institution.status === "verified" && (
          <div>
            <Button variant="secondary" onClick={() => setAdding(true)}>
              Add a representative
            </Button>
          </div>
        )
      )}
    </>
  );
}

/** Everyone who represents the institution or is waiting to, and adding someone for Ruxstar to check. */
export function RepresentativesScreen({ id }: { id: string }) {
  return (
    <Managed id={id}>
      {(i) => (
        <>
          <h1 className={vendor.title}>Representatives</h1>
          <NotVerifiedNote institution={i} />
          <Reps institution={i} />
        </>
      )}
    </Managed>
  );
}
