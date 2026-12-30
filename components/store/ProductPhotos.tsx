"use client";

import { useRef, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import type { VendorProduct } from "@/lib/api/store";
import { shrinkPhoto } from "@/lib/photo";
import order from "@/components/shop/order.module.css";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./store.module.css";

export const MAX_PHOTOS = 4;
const PHOTO_SIDE = 1200;

export type PendingPhoto = { blob: Blob; url: string };
/** For a product that exists: each change is saved at once. */
export interface PhotoActions {
  add: (file: Blob) => Promise<void>;
  main: (photoId: string) => Promise<void>;
  remove: (photoId: string) => Promise<void>;
}

/** Up to 4 photos of a product, the first one the main one. Before the product exists they wait in `pending`. */
export function ProductPhotos({
  product,
  canPhoto,
  pending,
  onPending,
  actions,
  onFailure,
  where,
}: {
  product: VendorProduct | null;
  canPhoto: boolean;
  pending: PendingPhoto[];
  onPending: (next: PendingPhoto[]) => void;
  actions?: PhotoActions;
  onFailure: (message: string | null) => void;
  /** "shop", "store": where customers see it. */
  where: string;
}) {
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const shown = product ? (product.photos ?? []).map((p) => ({ id: p.id, url: p.url })) : pending.map((p) => ({ id: p.url, url: p.url }));
  const room = MAX_PHOTOS - shown.length;

  const run = async (action: () => Promise<void>) => {
    onFailure(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      onFailure(err instanceof ApiError ? formError(err).message : "That file is not a photo we can read.");
    } finally {
      setBusy(false);
    }
  };
  const pick = (files: File[]) =>
    run(async () => {
      const made: PendingPhoto[] = [];
      try {
        for (const file of files.slice(0, room)) {
          const blob = await shrinkPhoto(file, PHOTO_SIDE, 1);
          if (product) await actions?.add(blob);
          else made.push({ blob, url: URL.createObjectURL(blob) });
        }
      } finally {
        if (made.length) onPending([...pending, ...made]);
      }
      if (files.length > room) onFailure(`A product can have up to ${MAX_PHOTOS} photos. The rest were left out.`);
    });
  const main = (id: string) =>
    run(async () => {
      if (product) await actions?.main(id);
      else onPending([...pending.filter((p) => p.url === id), ...pending.filter((p) => p.url !== id)]);
    });
  const remove = (id: string) =>
    run(async () => {
      if (product) return actions?.remove(id);
      URL.revokeObjectURL(id);
      onPending(pending.filter((p) => p.url !== id));
    });

  return (
    <>
      <h2 className={vendor.overline}>Photos</h2>
      {shown.length > 0 && (
        <ul className={styles.photoSet}>
          {shown.map((p, i) => (
            <li key={p.id}>
              <span className={styles.photoPick}>
                <img src={p.url} width={96} height={96} alt={`Product photo ${i + 1}`} />
              </span>
              {i === 0 ? (
                <span className={order.faint}>Main photo</span>
              ) : (
                canPhoto && (
                  <Button variant="ghost" disabled={busy} aria-label={`Make photo ${i + 1} the main one`} onClick={() => void main(p.id)}>
                    Make main
                  </Button>
                )
              )}
              {canPhoto && (
                <Button variant="ghost" disabled={busy} aria-label={`Remove photo ${i + 1}`} onClick={() => void remove(p.id)}>
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canPhoto ? (
        room > 0 && (
          <div>
            <Button variant="secondary" loading={busy} icon={<Icon name="camera" size={16} />} onClick={() => fileInput.current?.click()}>
              {shown.length ? "Add another photo" : "Add photos"}
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = "";
                if (files.length) void pick(files);
              }}
            />
          </div>
        )
      ) : (
        <span className={order.faint}>The owner adds the photos.</span>
      )}
      <p className={order.faint}>{`Up to ${MAX_PHOTOS} square photos, cropped from the middle. The main one shows on the ${where}, and all of them on the product page.`}</p>
    </>
  );
}
