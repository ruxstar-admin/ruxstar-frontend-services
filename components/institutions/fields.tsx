"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Icon, Input } from "@/components/ui";
import { TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { uploadPhoto } from "@/lib/api/social";
import { DESIGNATION_MAX, EMAIL, EMAIL_MAX, PROOF_MAX, PROOF_MIN, PROOF_PHOTO_SIDE, PROOF_PHOTOS_MAX } from "@/lib/institutions";
import { shrinkPhoto } from "@/lib/photo";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./institutions.module.css";

/** A photo uploaded with POST /social/media, waiting to be sent with the form. */
export interface Picked {
  id: string;
  url: string;
}

/**
 * Photos uploaded as they are picked, so the form only sends their ids. A photo not sent within a day is deleted by the
 * API, so a form left open that long needs its photos picked again.
 */
export function PhotoPicks({
  label,
  photos,
  max,
  side = PROOF_PHOTO_SIDE,
  aspect,
  hint,
  onChange,
}: {
  label: string;
  photos: Picked[];
  max: number;
  side?: number;
  aspect?: number;
  hint?: string;
  onChange: (photos: Picked[]) => void;
}) {
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const add = async (picked: File) => {
    setBusy(true);
    setFailure(null);
    try {
      const done = await uploadPhoto(await shrinkPhoto(picked, side, aspect));
      onChange([...photos, { id: done.id, url: done.url }]);
    } catch (err) {
      setFailure(err instanceof ApiError ? formError(err).message : "That file is not a photo we can read.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={vendor.field}>
      <span className={vendor.label} id={id}>
        {label}
      </span>
      <ul className={vendor.photos} aria-labelledby={id}>
        {photos.map((p, i) => (
          <li key={p.id} className={vendor.photo}>
            <img src={p.url} alt={`Photo ${i + 1}`} className={styles.proofPhoto} />
            <button type="button" className={vendor.photoRemove} aria-label={`Remove photo ${i + 1}`} disabled={busy} onClick={() => onChange(photos.filter((x) => x.id !== p.id))}>
              <Icon name="close" size={16} />
            </button>
          </li>
        ))}
        {photos.length < max && (
          <li>
            <button type="button" className={vendor.addPhoto} aria-label={busy ? "Uploading" : "Add a photo"} disabled={busy} onClick={() => file.current?.click()}>
              <Icon name={busy ? "clock" : "camera"} size={28} />
            </button>
            <input
              ref={file}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                const picked = e.target.files?.[0];
                e.target.value = "";
                if (picked) void add(picked);
              }}
            />
          </li>
        )}
      </ul>
      {failure ? (
        <p className={vendor.error} role="alert">
          {failure}
        </p>
      ) : (
        hint && <p className={vendor.faint}>{hint}</p>
      )}
    </div>
  );
}

export interface Proof {
  designation: string;
  officialEmail: string;
  proof: string;
  photos: Picked[];
}
export const NO_PROOF: Proof = { designation: "", officialEmail: "", proof: "", photos: [] };
export type ProofErrors = Partial<Record<"designation" | "officialEmail" | "proof", string>>;

/** What's wrong with the proof, by field; empty when it can be sent. */
export function checkProof(p: Proof): ProofErrors {
  const found: ProofErrors = {};
  if (p.designation.trim().length < 2) found.designation = "Say their role there, like Principal or Placement officer.";
  if (p.officialEmail.trim() && !EMAIL.test(p.officialEmail.trim())) found.officialEmail = "That doesn't look like an email address.";
  if (p.proof.trim().length < PROOF_MIN) found.proof = "Tell Ruxstar how to check, in a few words at least.";
  return found;
}

/** The proof's body for the API. */
export const proofBody = (p: Proof) => ({
  designation: p.designation.trim(),
  ...(p.officialEmail.trim() ? { officialEmail: p.officialEmail.trim() } : {}),
  proof: p.proof.trim(),
  ...(p.photos.length ? { proofPhotoIds: p.photos.map((x) => x.id) } : {}),
});

/** Designation, official email, what proves it and photos of it. Only the Ruxstar team sees these. `photos` replaces the photo picker. */
export function ProofFields({
  value,
  onChange,
  errors,
  whose = "your",
  photos,
}: {
  value: Proof;
  onChange: (next: Proof) => void;
  errors: ProofErrors;
  whose?: "your" | "their";
  photos?: ReactNode;
}) {
  const set = (patch: Partial<Proof>) => onChange({ ...value, ...patch });
  return (
    <>
      <Input
        label={whose === "your" ? "Your role there" : "Their role there"}
        placeholder="Principal, Dean, Placement officer"
        value={value.designation}
        maxLength={DESIGNATION_MAX}
        error={errors.designation}
        onChange={(e) => set({ designation: e.target.value })}
      />
      <Input
        label="Official email (optional)"
        type="email"
        placeholder="name@college.edu.in"
        value={value.officialEmail}
        maxLength={EMAIL_MAX}
        error={errors.officialEmail}
        hint={whose === "your" ? "Your address at the institution, if you have one." : "Their address at the institution, if they have one."}
        autoComplete="off"
        onChange={(e) => set({ officialEmail: e.target.value })}
      />
      <TextArea
        label="Proof"
        value={value.proof}
        max={PROOF_MAX}
        placeholder="An ID card number, a letter from the institution, or who at the institution Ruxstar can call to check."
        error={errors.proof}
        onChange={(proof) => set({ proof })}
      />
      {photos ?? <ProofPhotoPicks value={value.photos} onChange={(next) => set({ photos: next })} />}
    </>
  );
}

export function ProofPhotoPicks({ value, onChange }: { value: Picked[]; onChange: (photos: Picked[]) => void }) {
  return (
    <PhotoPicks
      label={`Photos of the proof (up to ${PROOF_PHOTOS_MAX})`}
      photos={value}
      max={PROOF_PHOTOS_MAX}
      hint="An ID card or a letter. Only the Ruxstar team sees these."
      onChange={onChange}
    />
  );
}
