import { useEffect, useState } from "react";

// Rasterizes the teacher's uploaded answer sheet so highlights are drawn over
// the ORIGINAL document. PDFs render page-by-page via pdf.js; images are used
// directly. Returns null (caller falls back to the bundled demo scan) while
// rendering, when disabled, or on failure.
export function useUploadedSheetPages(file, enabled) {
  const [pages, setPages] = useState(null); // [{ url, ratio }]

  useEffect(() => {
    if (!enabled || !file) {
      setPages(null);
      return undefined;
    }
    let cancelled = false;

    (async () => {
      try {
        if (/^image\//.test(file.type) || /\.(png|jpe?g)$/i.test(file.name)) {
          const url = URL.createObjectURL(file);
          const img = new Image();
          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = url;
          });
          if (!cancelled) setPages([{ url, ratio: img.height / img.width }]);
          return;
        }

        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
          import.meta.url
        ).toString();
        const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
        const out = [];
        for (let i = 1; i <= doc.numPages; i += 1) {
          const page = await doc.getPage(i);
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
          out.push({
            url: canvas.toDataURL("image/jpeg", 0.85),
            ratio: viewport.height / viewport.width,
          });
          if (cancelled) return;
        }
        if (!cancelled) setPages(out);
      } catch {
        if (!cancelled) setPages(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file, enabled]);

  return pages;
}
