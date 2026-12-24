"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Empty } from "@/components/social/PostList";
import { useMe, useOnSignedOut, useSignInFirst } from "@/components/social/session";
import { Button, Icon, Input, Skeleton, useToast } from "@/components/ui";
import { Back, TextArea } from "@/components/vendor/parts";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { getInstitution, registerInstitution, updateInstitution, type Institution, type InstitutionPatch, type InstitutionType } from "@/lib/api/institutions";
import {
  ABOUT_MAX,
  ADDRESS_MAX,
  CITY_MAX,
  COVER_ASPECT,
  COVER_SIDE,
  institutionHref,
  LOGO_SIDE,
  manageHref,
  NAME_MAX,
  NAME_MIN,
  REG_MAX,
  TYPE_LABEL,
  TYPES,
  websiteOf,
  WEBSITE_MAX,
} from "@/lib/institutions";
import { checkProof, NO_PROOF, PhotoPicks, proofBody, ProofFields, type Picked, type Proof, type ProofErrors } from "./fields";
import vendor from "@/components/vendor/vendor.module.css";

type Field = "name" | "type" | "city" | "address" | "about" | "website" | "registrationNo";
type Values = Record<Field, string>;
type Errors = Partial<Record<Field, string>> & ProofErrors;

const EMPTY: Values = { name: "", type: "", city: "", address: "", about: "", website: "", registrationNo: "" };
const KEPT = "kept";

const valuesOf = (i: Institution): Values => ({
  name: i.name,
  type: i.type,
  city: i.city,
  address: i.address,
  about: i.about,
  website: i.website ?? "",
  registrationNo: i.registrationNo ?? "",
});
const photoOf = (p: Institution["logo"]): Picked[] => (p ? [{ id: KEPT, url: p.url }] : []);

/** Its verified representatives manage it; anyone else goes back to its page. */
const homeOf = (i: Institution) => (i.status === "verified" && i.me.representative === "verified" ? manageHref(i) : institutionHref(i));

function check(v: Values): Errors {
  const found: Errors = {};
  if (v.name.trim().length < NAME_MIN) found.name = `At least ${NAME_MIN} characters.`;
  if (!v.type) found.type = "Pick what kind of place it is.";
  if (v.city.trim().length < 2) found.city = "Which city is it in?";
  if (v.address.trim().length < 5) found.address = "Its full address, so students and Ruxstar can find it.";
  if (v.website.trim() && !websiteOf(v.website)) found.website = "An address like https://college.edu.in.";
  if (v.registrationNo.trim() && v.registrationNo.trim().length < 2) found.registrationNo = "At least 2 characters, or leave it empty.";
  return found;
}

/** Field errors the API named, by the last part of their path. */
function apiErrors(err: unknown): Errors {
  if (!(err instanceof ApiError)) return {};
  const found: Errors = {};
  for (const d of err.details) {
    const key = d.path?.split("/").pop();
    if (key && ["name", "type", "city", "address", "about", "website", "registrationNo", "designation", "officialEmail", "proof"].includes(key)) {
      found[key as keyof Errors] = d.message;
    }
  }
  return found;
}

/** The institution already on Ruxstar that a CONFLICT on the name or registration number names. */
type Duplicate = { id: string; name: string; status: Institution["status"]; communityId: string | null };

function duplicateOf(err: unknown): Duplicate | null {
  if (!(err instanceof ApiError) || err.code !== "CONFLICT") return null;
  for (const d of err.details) {
    const found = d.existing as Partial<Duplicate> | undefined;
    if (found && typeof found.id === "string" && typeof found.name === "string") {
      return { id: found.id, name: found.name, status: found.status ?? "pending", communityId: found.communityId ?? null };
    }
  }
  return null;
}

function DuplicateNote({ found }: { found: Duplicate }) {
  const open = found.status === "verified" && found.communityId;
  return (
    <div className={vendor.note} data-tone="danger" role="alert">
      <Icon name="school" size={18} />
      <div>
        <strong>This college is already on Ruxstar</strong>
        <p>
          {open ? (
            <>
              {`${found.name} has its own community. `}
              <Link href={`/communities/${found.communityId}`}>Open it</Link>
              {" and ask to join, or ask its representatives to add you."}
            </>
          ) : (
            `${found.name} is already waiting for review. Ruxstar is checking it, so there is no need to add it again.`
          )}
        </p>
      </div>
    </div>
  );
}

/**
 * Asking for an institution's page (you become its first representative once Ruxstar checks you), or with `id`, changing
 * it. Photos are uploaded as they are picked.
 */
export function InstitutionForm({ id }: { id?: string }) {
  const me = useMe();
  const router = useRouter();
  const toast = useToast();
  const signInFirst = useSignInFirst();
  const onSignedOut = useOnSignedOut();
  const typeId = useId();
  const [existing, setExisting] = useState<Institution | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [values, setValues] = useState<Values>(EMPTY);
  const [logo, setLogo] = useState<Picked[]>([]);
  const [cover, setCover] = useState<Picked[]>([]);
  const [proof, setProof] = useState<Proof>(NO_PROOF);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<Duplicate | null>(null);
  const [saving, setSaving] = useState(false);
  const key = useRef(newIdempotencyKey());

  useEffect(() => {
    if (!id) return;
    let live = true;
    getInstitution(id).then(
      (i) => {
        if (!live) return;
        setExisting(i);
        setValues(valuesOf(i));
        setLogo(photoOf(i.logo));
        setCover(photoOf(i.cover));
      },
      (err) => live && !onSignedOut(err) && setLoadError(err),
    );
    return () => {
      live = false;
    };
  }, [id, onSignedOut]);

  const set = (field: Field) => (text: string) => {
    setValues((v) => ({ ...v, [field]: text }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    if (field === "name" || field === "city" || field === "registrationNo") setDuplicate(null);
  };

  /** Only what changed, for an edit. */
  function patchOf(i: Institution): InstitutionPatch {
    const before = valuesOf(i);
    const patch: InstitutionPatch = {};
    if (values.name.trim() !== before.name) patch.name = values.name.trim();
    if (values.type !== before.type) patch.type = values.type as InstitutionType;
    if (values.city.trim() !== before.city) patch.city = values.city.trim();
    if (values.address.trim() !== before.address) patch.address = values.address.trim();
    if (values.about.trim() !== before.about) patch.about = values.about.trim();
    const website = websiteOf(values.website);
    if ((website ?? "") !== before.website) patch.website = website;
    if (values.registrationNo.trim() !== before.registrationNo) patch.registrationNo = values.registrationNo.trim() || null;
    if ((logo[0]?.id ?? null) !== (i.logo ? KEPT : null)) patch.logoId = logo[0]?.id ?? null;
    if ((cover[0]?.id ?? null) !== (i.cover ? KEPT : null)) patch.coverId = cover[0]?.id ?? null;
    return patch;
  }

  const submit = async () => {
    if (me === null) return signInFirst();
    if (!me || saving) return;
    const found: Errors = { ...check(values), ...(id ? {} : checkProof(proof)) };
    setErrors(found);
    setFailure(null);
    setDuplicate(null);
    if (Object.values(found).some(Boolean)) return;
    setSaving(true);
    try {
      if (id && existing) {
        const patch = patchOf(existing);
        if (!Object.keys(patch).length) {
          router.push(homeOf(existing));
          return;
        }
        const after = await updateInstitution(id, patch, key.current);
        key.current = newIdempotencyKey();
        toast(existing.status === "rejected" ? "Saved and sent to Ruxstar to check again." : "Saved.", "success");
        router.push(homeOf(after));
      } else {
        const website = websiteOf(values.website);
        const made = await registerInstitution(
          {
            name: values.name.trim(),
            type: values.type as InstitutionType,
            city: values.city.trim(),
            address: values.address.trim(),
            ...(values.about.trim() ? { about: values.about.trim() } : {}),
            ...(website ? { website } : {}),
            ...(values.registrationNo.trim() ? { registrationNo: values.registrationNo.trim() } : {}),
            ...(logo[0] ? { logoId: logo[0].id } : {}),
            ...(cover[0] ? { coverId: cover[0].id } : {}),
            ...proofBody(proof),
          },
          key.current,
        );
        key.current = newIdempotencyKey();
        toast(`${made.name} is sent to Ruxstar. You'll hear once it's checked.`, "success");
        router.push(institutionHref(made));
      }
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      if (onSignedOut(err)) return;
      const same = duplicateOf(err);
      if (same) return setDuplicate(same);
      const named = apiErrors(err);
      if (Object.keys(named).length) setErrors(named);
      else setFailure(formError(err).message);
    } finally {
      setSaving(false);
    }
  };

  if (id && !existing) {
    return (
      <div className={vendor.page}>
        {loadError ? (
          <Empty title="Could not load this institution">
            <p>{formError(loadError).message}</p>
          </Empty>
        ) : (
          <Skeleton height={320} radius={18} />
        )}
      </div>
    );
  }

  return (
    <div className={vendor.page}>
      <Back href={existing ? homeOf(existing) : "/communities/new"}>{existing?.name ?? "New community"}</Back>
      <div className={vendor.head}>
        <h1 className={vendor.title}>{id ? "Edit institution" : "Add a college or institution"}</h1>
      </div>
      {!id && (
        <p className={vendor.muted}>
          For colleges, schools and coaching institutes. Ruxstar checks that you speak for it, then it becomes a college
          community: students join it, you run its clubs and events, and it earns a share of what its students buy on Ruxstar.
        </p>
      )}
      {existing?.status === "rejected" && existing.reason && (
        <p className={vendor.note} data-tone="danger">
          {`Ruxstar didn't verify it: ${existing.reason} Saving your changes sends it back to Ruxstar.`}
        </p>
      )}

      <form
        className={`${vendor.card} ${vendor.form}`}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Input label="Name" value={values.name} maxLength={NAME_MAX} error={errors.name} autoFocus={!id} onChange={(e) => set("name")(e.target.value)} />
        <div className={vendor.field}>
          <label htmlFor={typeId} className={vendor.label}>
            Kind
          </label>
          <select
            id={typeId}
            className={vendor.select}
            value={values.type}
            aria-invalid={errors.type ? true : undefined}
            onChange={(e) => set("type")(e.target.value)}
          >
            <option value="" disabled>
              School, college…
            </option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </select>
          {errors.type && (
            <p className={vendor.error} role="alert">
              {errors.type}
            </p>
          )}
        </div>
        <Input label="City" value={values.city} maxLength={CITY_MAX} error={errors.city} onChange={(e) => set("city")(e.target.value)} />
        <TextArea label="Address" value={values.address} max={ADDRESS_MAX} error={errors.address} onChange={set("address")} />
        <TextArea label="About (optional)" value={values.about} max={ABOUT_MAX} placeholder="What it teaches, since when, what it's known for." onChange={set("about")} />
        <Input
          label="Website (optional)"
          value={values.website}
          maxLength={WEBSITE_MAX}
          placeholder="https://college.edu.in"
          inputMode="url"
          autoCapitalize="none"
          error={errors.website}
          onChange={(e) => set("website")(e.target.value)}
        />
        <Input
          label="Registration or affiliation number (optional)"
          value={values.registrationNo}
          maxLength={REG_MAX}
          error={errors.registrationNo}
          onChange={(e) => set("registrationNo")(e.target.value)}
        />
        <PhotoPicks label="Logo (optional)" photos={logo} max={1} side={LOGO_SIDE} aspect={1} onChange={setLogo} />
        <PhotoPicks label="Cover photo (optional)" photos={cover} max={1} side={COVER_SIDE} aspect={COVER_ASPECT} hint="A wide photo of the campus." onChange={setCover} />

        {!id && (
          <>
            <h2 className={vendor.section}>Your proof</h2>
            <p className={vendor.faint}>Only the Ruxstar team sees this. It shows you speak for the institution.</p>
            <ProofFields value={proof} errors={errors} onChange={setProof} />
          </>
        )}

        {duplicate && <DuplicateNote found={duplicate} />}
        {failure && (
          <p className={vendor.error} role="alert">
            {failure}
          </p>
        )}
        <div className={vendor.actions}>
          <Button type="submit" loading={saving} disabled={me === undefined}>
            {id ? "Save" : "Send to Ruxstar"}
          </Button>
        </div>
      </form>
    </div>
  );
}
