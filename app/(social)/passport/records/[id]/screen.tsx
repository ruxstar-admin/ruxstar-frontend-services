"use client";

import { RecordView } from "@/components/passport/RecordView";
import { Empty } from "@/components/social/PostList";
import { useMe } from "@/components/social/session";
import { ButtonLink } from "@/components/ui";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { ApiError } from "@/lib/api/client";
import { passportRecord } from "@/lib/api/passport";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "@/components/passport/passport.module.css";

/** One record from your Passport, where its notification opens. Only its student can. */
export function RecordScreen({ id }: { id: string }) {
  const me = useMe();
  const { data, error, reload, setData } = useLoad(() => passportRecord(id), id);
  const back = me ? `/u/${me.username ?? me.id}#passport` : "/feed";
  // An address that isn't a record's reads as a bad request.
  const missing = error instanceof ApiError && (error.status === 404 || error.status === 400);

  return (
    <div className={vendor.page}>
      <Back href={back}>Passport</Back>
      {data ? (
        <>
          <h1 className={vendor.title}>{data.title}</h1>
          <div className={styles.sharedItem}>
            <RecordView record={data} onChanged={(shown) => setData((now) => now && { ...now, shown })} />
          </div>
        </>
      ) : missing ? (
        <Empty title="That record isn't in your Passport">
          <p>Check that you&apos;re signed in to the account it was issued to.</p>
          <ButtonLink href={back} variant="secondary">
            Open your Passport
          </ButtonLink>
        </Empty>
      ) : error ? (
        <Failed error={error} onRetry={reload} />
      ) : (
        <Loading rows={2} />
      )}
    </div>
  );
}
