"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { checkProof, NO_PROOF, proofBody, ProofFields, type Proof, type ProofErrors } from "@/components/institutions/fields";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Tag, useToast } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { getInstitution, sendMyProof } from "@/lib/api/institutions";
import { institutionHref, REP_LABEL } from "@/lib/institutions";
import vendor from "@/components/vendor/vendor.module.css";

/** Your own proof as a representative, while Ruxstar hasn't verified you. Sending it after a rejection asks Ruxstar again. */
export function MyProofScreen({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const { data: institution, error, reload } = useLoad(() => getInstitution(id), id);
  const [proof, setProof] = useState<Proof>(NO_PROOF);
  const [errors, setErrors] = useState<ProofErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const key = useRef(newIdempotencyKey());

  if (error && !institution) return <Failed error={error} onRetry={reload} />;
  if (!institution) return <Loading rows={2} />;
  const rep = institution.me.representative;
  const open = rep === "pending" || rep === "rejected";

  const send = async () => {
    const found = checkProof(proof);
    setErrors(found);
    setFailure(null);
    if (Object.values(found).some(Boolean)) return;
    setSaving(true);
    try {
      await sendMyProof(id, proofBody(proof), key.current);
      key.current = newIdempotencyKey();
      toast("Sent. Ruxstar will check it and tell you.", "success");
      router.push(institutionHref(id));
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) setFailure(formError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={vendor.page}>
      <Back href={institutionHref(id)}>{institution.name}</Back>
      <div className={vendor.head}>
        <h1 className={vendor.title}>Your proof</h1>
        {rep && <Tag tone={REP_LABEL[rep].tone}>{REP_LABEL[rep].label}</Tag>}
      </div>
      {!open ? (
        <p className={vendor.muted}>{rep ? "Ruxstar has already decided on you, so there's nothing to send." : "You don't represent this institution."}</p>
      ) : (
        <form
          className={`${vendor.card} ${vendor.form}`}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <p className={vendor.muted}>
            {`Show Ruxstar that you speak for ${institution.name}. This replaces what was sent for you before. Only the Ruxstar team sees it.`}
          </p>
          <ProofFields value={proof} errors={errors} onChange={setProof} />
          {failure && (
            <p className={vendor.error} role="alert">
              {failure}
            </p>
          )}
          <div className={vendor.actions}>
            <Button type="submit" loading={saving}>
              Send to Ruxstar
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
