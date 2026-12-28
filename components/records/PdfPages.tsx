"use client";

import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui";
import styles from "./records.module.css";

/** Repeats the watermark across a page, in the picture itself, so it can't be peeled off the screen. */
function stamp(context: CanvasRenderingContext2D, width: number, height: number, text: string) {
  const size = Math.max(14, width / 42);
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.font = `600 ${size}px sans-serif`;
  context.fillStyle = "rgb(90 20 60 / 22%)";
  context.translate(width / 2, height / 2);
  context.rotate(-Math.PI / 7);
  const step = context.measureText(text).width + size * 3;
  const reach = Math.hypot(width, height) / 2;
  for (let y = -reach, line = 0; y < reach; y += size * 7, line++) {
    for (let x = -reach - (line % 2 ? step / 2 : 0); x < reach; x += step) context.fillText(text, x, y);
  }
  context.restore();
}

/** Draws a private PDF or picture page by page, with the watermark in each when there is one. */
export function PdfPages({ blob, name, watermark }: { blob: Blob; name: string; watermark?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const holder = root.current;
    if (!holder) return;
    let live = true;
    let close: (() => void) | undefined;
    holder.replaceChildren();

    const add = (width: number, height: number, label: string) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", label);
      if (watermark) canvas.addEventListener("contextmenu", (e) => e.preventDefault());
      holder.append(canvas);
      return canvas.getContext("2d")!;
    };
    // Sharp on phones without using more memory than they have.
    const target = Math.min(1600, Math.max(600, holder.clientWidth) * Math.min(2, window.devicePixelRatio || 1));

    const draw = async () => {
      if (blob.type.startsWith("image/")) {
        const picture = await createImageBitmap(blob);
        if (!live) return;
        const scale = Math.min(1, target / picture.width);
        const width = Math.round(picture.width * scale);
        const height = Math.round(picture.height * scale);
        const context = add(width, height, name);
        context.drawImage(picture, 0, 0, width, height);
        if (watermark) stamp(context, width, height, watermark);
        return;
      }
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
      const task = pdfjs.getDocument({ data: await blob.arrayBuffer() });
      close = () => void task.destroy();
      if (!live) return close();
      const pdf = await task.promise;
      for (let n = 1; n <= pdf.numPages && live; n++) {
        const page = await pdf.getPage(n);
        if (!live) return;
        const viewport = page.getViewport({ scale: target / page.getViewport({ scale: 1 }).width });
        const context = add(Math.round(viewport.width), Math.round(viewport.height), `${name}, page ${n} of ${pdf.numPages}`);
        await page.render({ canvas: context.canvas, canvasContext: context, viewport }).promise;
        if (watermark) stamp(context, context.canvas.width, context.canvas.height, watermark);
        if (live && n === 1) setState("ready");
      }
    };
    draw().then(
      () => live && setState("ready"),
      () => live && setState("failed"),
    );
    return () => {
      live = false;
      close?.();
    };
  }, [blob, name, watermark]);

  return (
    <div className={styles.pages}>
      {state === "loading" && <Skeleton height={320} radius={12} />}
      {state === "failed" && (
        <p role="alert" className={styles.error}>
          This file couldn&apos;t be shown here.
        </p>
      )}
      <div ref={root} className={styles.sheets} />
    </div>
  );
}
