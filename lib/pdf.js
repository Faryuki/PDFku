import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";

const pdfBlob = (bytes) => new Blob([bytes], { type: "application/pdf" });
const toJpeg = (canvas, q) =>
  new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("Halaman terlalu besar"))), "image/jpeg", q));

function newCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.floor(w);
  c.height = Math.floor(h);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  return [c, ctx];
}

export async function merge(files) {
  const out = await PDFDocument.create();
  for (const f of files) {
    const src = await PDFDocument.load(await f.arrayBuffer());
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  return pdfBlob(await out.save());
}

// Render tiap halaman PDF menjadi JPEG
async function renderPages(file, scale, quality, onPage) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const doc = await task.promise;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const viewport = page.getViewport({ scale });
      const [canvas, ctx] = newCanvas(viewport.width, viewport.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      await onPage(await toJpeg(canvas, quality), i, viewport.width / scale, viewport.height / scale);
    }
  } finally {
    await task.destroy();
  }
}

export async function compress(file, { scale, quality }) {
  const out = await PDFDocument.create();
  await renderPages(file, scale, quality, async (jpg, i, w, h) => {
    const img = await out.embedJpg(await jpg.arrayBuffer());
    out.addPage([w, h]).drawImage(img, { x: 0, y: 0, width: w, height: h });
  });
  return pdfBlob(await out.save());
}

export async function pdfToJpg(file) {
  const zip = new JSZip();
  await renderPages(file, 2, 0.92, (jpg, i) => zip.file(`halaman-${String(i).padStart(3, "0")}.jpg`, jpg));
  return zip.generateAsync({ type: "blob" });
}

export async function imagesToPdf(files) {
  const out = await PDFDocument.create();
  for (const f of files) {
    const bmp = await createImageBitmap(f);
    const [canvas, ctx] = newCanvas(bmp.width, bmp.height);
    ctx.drawImage(bmp, 0, 0);
    const img = await out.embedJpg(await (await toJpeg(canvas, 0.92)).arrayBuffer());
    out.addPage([img.width, img.height]).drawImage(img, { x: 0, y: 0 });
  }
  return pdfBlob(await out.save());
}
