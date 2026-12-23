"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Empty } from "@/components/social/PostList";
import { useMe, useOnSignedOut, useSignInFirst } from "@/components/social/session";
import { Button, Icon, Input, Skeleton, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import {
  COMMUNITY_ABOUT_MAX,
  COMMUNITY_NAME_MAX,
  COMMUNITY_NAME_MIN,
  createCommunity,
  getCommunity,
  updateCommunity,
  type Community,
} from "@/lib/api/communities";
import field from "@/components/ui/Input.module.css";
import social from "@/components/social/social.module.css";
import styles from "./communities.module.css";

/** Start a community (you become its admin), or with `id`, change its name and about as its admin. */
export function CommunityForm({ id }: { id?: string }) {
  const me = useMe();
  const router = useRouter();
  const toast = useToast();
  const signInFirst = useSignInFirst();
  const onSignedOut = useOnSignedOut();
  const aboutId = useId();
  const [existing, setExisting] = useState<Community | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [name, setName] = useState<string | null>(null);
  const [about, setAbout] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    let live = true;
    getCommunity(id).then(
      (c) => live && setExisting(c),
      (err) => live && setLoadError(err),
    );
    return () => {
      live = false;
    };
  }, [id]);

  const nameShown = name ?? existing?.name ?? "";
  const aboutShown = about ?? existing?.about ?? "";
  const ready = nameShown.trim().length >= COMMUNITY_NAME_MIN && (!id || name !== null || about !== null);

  const submit = async () => {
    if (me === null) return signInFirst();
    if (!me) return;
    if (!ready || saving) return;
    setSaving(true);
    setNameError(undefined);
    try {
      if (id) {
        await updateCommunity(id, {
          ...(name !== null ? { name: name.trim() } : {}),
          ...(about !== null ? { about: about.trim() } : {}),
        });
        toast("Saved.", "success");
        router.push(`/communities/${id}`);
      } else {
        const made = await createCommunity({ name: nameShown.trim(), about: aboutShown.trim() });
        toast(`${made.name} is ready. You are its admin.`, "success");
        router.push(`/communities/${made.id}`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === "COMMUNITY_NAME_TAKEN") setNameError(err.message);
      else if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      setSaving(false);
    }
  };

  if (id && !existing) {
    return (
      <div className={social.column}>
        {loadError ? (
          <Empty title="Could not load this community">
            <p>{formError(loadError).message}</p>
          </Empty>
        ) : (
          <Skeleton height={240} radius={18} />
        )}
      </div>
    );
  }

  return (
    <div className={social.column}>
      <Link href={id ? `/communities/${id}` : "/communities/new"} className={social.back}>
        <Icon name="arrow-left" size={18} /> {existing?.name ?? "New community"}
      </Link>
      <h1 className={social.title}>{id ? "Edit community" : "Start a community"}</h1>
      {!id && <p className={social.subtitle}>Anyone can find it, read it and join. You are its admin: you choose who else can post.</p>}

      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Input
          label="Name"
          value={nameShown}
          minLength={COMMUNITY_NAME_MIN}
          maxLength={COMMUNITY_NAME_MAX}
          required
          autoFocus={!id}
          error={nameError}
          hint={id ? "Its link stays as it was made." : "No two communities can have names that read the same."}
          onChange={(e) => {
            setName(e.target.value);
            setNameError(undefined);
          }}
        />
        <div className={field.field}>
          <label htmlFor={aboutId} className={field.label}>
            About
          </label>
          <textarea
            id={aboutId}
            className={styles.textBox}
            value={aboutShown}
            maxLength={COMMUNITY_ABOUT_MAX}
            placeholder="What is it for, and who should join?"
            rows={4}
            onChange={(e) => setAbout(e.target.value)}
          />
          <p className={field.hint}>{`${aboutShown.length}/${COMMUNITY_ABOUT_MAX}`}</p>
        </div>
        <div className={styles.formActions}>
          <Button type="submit" loading={saving} disabled={!ready || me === undefined}>
            {id ? "Save" : "Start community"}
          </Button>
        </div>
      </form>
    </div>
  );
}
