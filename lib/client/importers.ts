import { importKind, parseComicZip, parseEpub, parseTxt } from "../parse";
import { splitIntoChapters } from "../text";
import type { PersonalItem, WorkType } from "../types";
import { newId, putBlob, putChapters, putItem, putPages } from "./db";

export interface ImportResult {
  item?: PersonalItem;
  file: string;
  error?: string;
}

function baseItem(partial: Partial<PersonalItem> & { title: string }): PersonalItem {
  return {
    id: newId(),
    kind: "import",
    author: "Unknown author",
    type: "novel",
    language: "Unknown",
    group: "Imported",
    status: "unread",
    favorite: false,
    totalChapters: 0,
    totalPages: 0,
    progressChapter: 0,
    progressPage: 0,
    progressPercent: 0,
    createdAt: Date.now(),
    ...partial,
  };
}

/**
 * PDF: extract text with pdfjs-dist and chapter it like a novel. If the PDF
 * is scanned images (no text layer), keep the file itself and read it in an
 * embedded viewer instead of pretending extraction worked.
 */
async function importPdf(file: File): Promise<PersonalItem> {
  const data = await file.arrayBuffer();
  let chapters: { title: string; paragraphs: string[] }[] = [];
  let title = file.name.replace(/\.pdf$/i, "").replace(/[_]+/g, " ");
  let author = "Unknown author";
  try {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) }).promise;
    try {
      const meta = await doc.getMetadata();
      const info = meta.info as { Title?: string; Author?: string } | undefined;
      if (info?.Title?.trim()) title = info.Title.trim();
      if (info?.Author?.trim()) author = info.Author.trim();
    } catch { /* metadata is optional */ }
    const pageTexts: string[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      let text = "";
      for (const item of content.items) {
        if ("str" in item) {
          text += item.str;
          text += item.hasEOL ? "\n" : " ";
        }
      }
      pageTexts.push(text.trim());
    }
    const full = pageTexts.join("\n\n");
    if (full.replace(/\s/g, "").length >= 400) {
      chapters = splitIntoChapters(full);
    }
    await doc.destroy();
  } catch {
    chapters = [];
  }

  if (chapters.length > 0) {
    const item = baseItem({
      title, author, format: "pdf", type: "book", totalChapters: chapters.length,
    });
    await putChapters(item.id, chapters);
    await putItem(item);
    return item;
  }
  const pdfBlobId = await putBlob(new Blob([data], { type: "application/pdf" }));
  const item = baseItem({ title, author, format: "pdf", type: "book", pdfBlobId });
  await putItem(item);
  return item;
}

async function importOne(file: File): Promise<PersonalItem> {
  const kind = importKind(file.name);
  if (!kind) {
    throw new Error("Unsupported file. Use EPUB, TXT, PDF, CBZ or ZIP.");
  }
  if (kind === "pdf") return importPdf(file);
  const data = await file.arrayBuffer();

  if (kind === "txt") {
    const parsed = parseTxt(new TextDecoder().decode(data), file.name);
    if (parsed.chapters.length === 0) throw new Error("No readable text in this file");
    const item = baseItem({
      title: parsed.title, author: parsed.author, format: "txt",
      totalChapters: parsed.chapters.length,
    });
    await putChapters(item.id, parsed.chapters);
    await putItem(item);
    return item;
  }

  if (kind === "epub") {
    const parsed = await parseEpub(data, file.name);
    const item = baseItem({
      title: parsed.title, author: parsed.author, format: "epub",
      totalChapters: parsed.chapters.length,
    });
    if (parsed.cover) {
      item.coverBlobId = await putBlob(
        new Blob([parsed.cover.data as BlobPart], { type: parsed.cover.mime }),
      );
    }
    await putChapters(item.id, parsed.chapters);
    await putItem(item);
    return item;
  }

  // CBZ / ZIP: image comic. A ZIP wrapping an EPUB/TXT is unwrapped instead.
  try {
    const comic = await parseComicZip(data, file.name);
    const blobs = comic.pages.map(
      (p) => new Blob([p.data as BlobPart], { type: p.mime }),
    );
    const type: WorkType = "manga";
    const item = baseItem({
      title: comic.title, author: "Unknown author", format: kind, type,
      group: "Comics", totalPages: blobs.length,
    });
    item.coverBlobId = await putBlob(blobs[0]);
    await putPages(item.id, blobs);
    await putItem(item);
    return item;
  } catch (comicError) {
    if (kind === "zip") {
      const JSZip = (await import("jszip")).default;
      const zip = await JSZip.loadAsync(data);
      const inner = Object.keys(zip.files).find(
        (n) => !zip.files[n].dir && /\.(epub|txt)$/i.test(n),
      );
      if (inner) {
        const innerData = await zip.file(inner)!.async("arraybuffer");
        return importOne(new File([innerData], inner.split("/").pop() ?? inner));
      }
    }
    throw comicError;
  }
}

export async function importFiles(
  files: File[],
  onProgress?: (done: number, total: number, name: string) => void,
): Promise<ImportResult[]> {
  const results: ImportResult[] = [];
  for (let i = 0; i < files.length; i++) {
    onProgress?.(i, files.length, files[i].name);
    try {
      const item = await importOne(files[i]);
      results.push({ item, file: files[i].name });
    } catch (e) {
      results.push({
        file: files[i].name,
        error: e instanceof Error ? e.message : "Import failed",
      });
    }
  }
  onProgress?.(files.length, files.length, "");
  return results;
}
