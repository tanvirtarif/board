import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { BoardPage, NoteMeta, PdfTextBox } from '../types/board';
import { renderPageToCanvas } from './canvasRenderer';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ImportedPdfPage {
  width: number;
  height: number;
  dataUrl: string;
  textBoxes: PdfTextBox[];
}

export async function importPdfFile(file: File): Promise<ImportedPdfPage[]> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const results: ImportedPdfPage[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    // Target crisp 1600px width for teaching clarity
    const targetScale = Math.min(2.2, Math.max(1.2, 1600 / baseViewport.width));
    const viewport = page.getViewport({ scale: targetScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
    }

    // Extract text boxes for Smart PDF Highlighter Text Snapping
    const textBoxes: PdfTextBox[] = [];
    try {
      const textContent = await page.getTextContent();
      for (const item of textContent.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
        const fontHeight = Math.hypot(tx[2], tx[3]) || item.height * targetScale || 16;
        const w = Math.max(8, (item.width || 20) * targetScale);
        textBoxes.push({
          x: tx[4],
          y: tx[5] - fontHeight * 0.85,
          width: w,
          height: fontHeight * 1.15,
          text: item.str,
        });
      }
    } catch {
      // Scanned image PDFs have no text layer
    }

    results.push({
      width: canvas.width,
      height: canvas.height,
      dataUrl: canvas.toDataURL('image/jpeg', 0.88),
      textBoxes,
    });
  }

  return results;
}

export async function exportNoteAsPdf(note: NoteMeta, pages: BoardPage[]): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(note.title || 'Notation+ Note');

  for (const page of pages) {
    const canvas = document.createElement('canvas');
    canvas.width = page.width;
    canvas.height = page.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    // Wait briefly if page contains images so they are decoded
    await preloadPageImages(page);
    renderPageToCanvas(ctx, page);

    const pngBytes = await new Promise<Uint8Array>((resolve) => {
      canvas.toBlob(async (blob) => {
        if (!blob) return resolve(new Uint8Array());
        resolve(new Uint8Array(await blob.arrayBuffer()));
      }, 'image/png');
    });

    if (pngBytes.length === 0) continue;
    const embedded = await pdfDoc.embedPng(pngBytes);
    const pdfPage = pdfDoc.addPage([page.width * 0.5, page.height * 0.5]);
    pdfPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: page.width * 0.5,
      height: page.height * 0.5,
    });
  }

  const bytes = await pdfDoc.save();
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
  triggerDownload(blob, `${sanitizeFilename(note.title)}.pdf`);
}

export async function exportPageAsPng(title: string, page: BoardPage): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = page.width;
  canvas.height = page.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  await preloadPageImages(page);
  renderPageToCanvas(ctx, page);
  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, `${sanitizeFilename(title)}-page-${page.order + 1}.png`);
  }, 'image/png');
}

export async function exportPageAsSvg(title: string, page: BoardPage): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = page.width;
  canvas.height = page.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  await preloadPageImages(page);
  renderPageToCanvas(ctx, page);
  const dataUrl = canvas.toDataURL('image/png');
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${page.width}" height="${page.height}" viewBox="0 0 ${page.width} ${page.height}">
  <image href="${dataUrl}" width="${page.width}" height="${page.height}" />
</svg>`;
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(title)}-page-${page.order + 1}.svg`);
}

export function exportNoteBackupJson(note: NoteMeta, pages: BoardPage[]): void {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    note,
    pages,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `${sanitizeFilename(note.title)}.notation.json`);
}

export async function parseNoteBackupJson(
  file: File
): Promise<{ note: NoteMeta; pages: BoardPage[] }> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed?.note || !Array.isArray(parsed?.pages)) {
    throw new Error('Invalid .notation.json backup file');
  }
  return { note: parsed.note, pages: parsed.pages };
}

async function preloadPageImages(page: BoardPage): Promise<void> {
  const urls: string[] = [];
  if (page.pdfBgDataUrl) urls.push(page.pdfBgDataUrl);
  for (const el of page.elements) {
    if (el.type === 'image' && el.src) urls.push(el.src);
  }
  await Promise.all(
    urls.map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = src;
        })
    )
  );
}

function sanitizeFilename(name: string): string {
  return (name || 'notation-board').replace(/[^a-zA-Z0-9\u0980-\u09FF_-]+/g, '_').slice(0, 60);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
