"use client";

import { useEffect, useRef, useState } from "react";

/** Renders page 1 to a canvas; unlike an iframe this also works on phones. */
export function PdfPreview({ pdf }: { pdf: Blob }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState<Blob | null>(null);

  useEffect(() => {
    let cancelled = false;
    let destroy: (() => Promise<void>) | undefined;
    (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      const task = pdfjs.getDocument({ data: new Uint8Array(await pdf.arrayBuffer()) });
      destroy = () => task.destroy();
      const page = await (await task.promise).getPage(1);
      if (cancelled || !canvasRef.current) return;
      // Rendered at a fixed high resolution and scaled by CSS.
      const viewport = page.getViewport({ scale: 2 });
      const buffer = document.createElement("canvas");
      buffer.width = viewport.width;
      buffer.height = viewport.height;
      await page.render({ canvas: buffer, viewport }).promise;
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      canvas.width = buffer.width;
      canvas.height = buffer.height;
      canvas.getContext("2d")!.drawImage(buffer, 0, 0);
    })().catch(() => !cancelled && setFailed(pdf));
    return () => {
      cancelled = true;
      void destroy?.();
    };
  }, [pdf]);

  if (failed === pdf)
    return <p className="p-6 text-sm text-muted-foreground">Preview unavailable. Download the PDF to check it.</p>;
  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Preview of the generated protocol"
      className="aspect-[596/842] w-full rounded-lg border bg-white"
    />
  );
}
