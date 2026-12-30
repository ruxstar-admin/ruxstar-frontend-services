import type { PDFDocumentProxy } from "pdfjs-dist";

export async function openPdf(url: string): Promise<{ pdf: PDFDocumentProxy; close: () => void }> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("The file didn't open.");
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: await response.arrayBuffer() });
  return { pdf: await task.promise, close: () => void task.destroy() };
}

/** One page as a picture, `width` pixels wide. */
export async function drawPage(pdf: PDFDocumentProxy, n: number, width: number): Promise<HTMLCanvasElement> {
  const page = await pdf.getPage(n);
  const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const canvasContext = canvas.getContext("2d", { willReadFrequently: true })!;
  await page.render({ canvas, canvasContext, viewport }).promise;
  return canvas;
}

/** More than a speck of colour. Scans have a slight tint, so near-greys don't count. */
export function hasColour(canvas: HTMLCanvasElement): boolean {
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  let found = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (Math.max(data[i]!, data[i + 1]!, data[i + 2]!) - Math.min(data[i]!, data[i + 1]!, data[i + 2]!) > 40) found++;
  }
  return found > (canvas.width * canvas.height) / 1000;
}

export async function pictureOf(file: Blob, width: number): Promise<string> {
  if (file.type === "application/pdf") {
    const url = URL.createObjectURL(file);
    try {
      const { pdf, close } = await openPdf(url);
      const picture = (await drawPage(pdf, 1, width)).toDataURL("image/jpeg", 0.85);
      close();
      return picture;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, width / bitmap.width);
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}
