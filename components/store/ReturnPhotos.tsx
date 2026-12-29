"use client";

import { useEffect, useRef, useState } from "react";
import { useOnSignedOut } from "@/components/social/session";
import { Icon } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { ApiError, newIdempotencyKey } from "@/lib/api/client";
import { STORE_API, type StoreModule } from "@/lib/api/store";
import type { ReturnPhotosView } from "@/lib/api/store-types";
import { shrinkPhoto } from "@/lib/photo";
import styles from "@/components/shop/order.module.css";

const PHOTO_SIDE = 1600;

/** Photos of what arrived, on a return: the customer adds up to 3, and the shop and Ruxstar see them. Same as the app. */
export function ReturnPhotos({ module, orderId, viewer, status }: { module: StoreModule; orderId: string; viewer: "customer" | "desk" | "staff"; status: string }) {
  const onSignedOut = useOnSignedOut();
  const [data, setData] = useState<ReturnPhotosView | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());

  useEffect(() => {
    let live = true;
    STORE_API[module].returnPhotos(orderId, viewer).then(
      (next) => live && setData(next),
      (err) => live && !onSignedOut(err) && setError("The photos didn’t load. Refresh to try again."),
    );
    return () => {
      live = false;
    };
  }, [module, orderId, viewer, status, onSignedOut]);

  const add = async (file: File) => {
    setAdding(true);
    setError(null);
    try {
      setData(await STORE_API[module].addReturnPhoto(orderId, await shrinkPhoto(file, PHOTO_SIDE), key.current));
      key.current = newIdempotencyKey();
    } catch (err) {
      if (err instanceof ApiError && err.status > 0 && err.status < 500) key.current = newIdempotencyKey();
      if (!onSignedOut(err)) setError(formError(err).message);
    } finally {
      setAdding(false);
    }
  };

  const room = viewer === "customer" && !!data?.canAdd;
  if (!error && !data?.photos.length && !room) return null;
  return (
    <>
      {room && <p className={styles.small}>Add up to 3 photos of what arrived. They help settle it faster.</p>}
      {(!!data?.photos.length || room) && (
        <div className={styles.photos}>
          {data?.photos.map((photo, i) => (
            <a key={photo.id} href={photo.url} target="_blank" rel="noreferrer" className={styles.photo}>
              <img src={photo.url} alt={`Photo ${i + 1}`} />
            </a>
          ))}
          {room && (
            <label className={styles.addPhoto} data-busy={adding ? true : undefined}>
              <Icon name="camera" size={20} />
              <span className={styles.faint}>{adding ? "Adding…" : "Add photo"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={adding}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void add(file);
                }}
              />
            </label>
          )}
        </div>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </>
  );
}
