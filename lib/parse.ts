import JSZip from "jszip";
import type { Chapter } from "./types";
import { decodeEntities, htmlToParagraphs, naturalCompare, splitIntoChapters } from "./text.ts";

/**
 * Pure parsers for user-imported files. No DOM, no network: the same code
 * runs in the browser import flow and in the Node test fixtures.
 */

export interface ParsedBook {
  title: string;
  author: string;
  chapters: Chapter[];
  cover?: { data: Uint8Array; mime: string };
}

export interface ParsedComic {
  title: string;
  pages: { name: string; data: Uint8Array; mime: string }[];
}

const IMAGE_MIME: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
  webp: "image/webp", gif: "image/gif", avif: "image/avif", bmp: "image/bmp",
};

export function imageMime(name: string): string | undefined {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return IMAGE_MIME[ext];
}

export function fileTitle(name: string): string {
  return name
    .replace(/\.[^.]+$/, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseTxt(text: string, filename: string): ParsedBook {
  const clean = text.replace(/^\uFEFF/, "");
  // "Title by Author" first-line convention, when present.
  let title = fileTitle(filename);
  let author = "Unknown author";
  const firstLines = clean.split("\n").slice(0, 5);
  for (const line of firstLines) {
    const m = line.trim().match(/^(.{2,80}?)\s+by\s+(.{2,60})$/i);
    if (m) {
      title = m[1].trim();
      author = m[2].trim();
      break;
    }
  }
  return { title, author, chapters: splitIntoChapters(clean) };
}

function xmlText(xml: string, tag: string): string | undefined {
  const re = new RegExp(`<(?:\\w+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${tag}>`, "i");
  const m = xml.match(re);
  if (!m) return undefined;
  const t = decodeEntities(m[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  return t || undefined;
}

function attr(tag: string, name: string): string | undefined {
  const m = tag.match(new RegExp(`${name}\\s*=\\s*"([^"]*)"`, "i")) ??
    tag.match(new RegExp(`${name}\\s*=\\s*'([^']*)'`, "i"));
  return m ? decodeEntities(m[1]) : undefined;
}

function resolvePath(baseDir: string, href: string): string {
  const clean = decodeURIComponent(href.split("#")[0]);
  const parts = (baseDir ? baseDir.split("/") : []).concat(clean.split("/"));
  const out: string[] = [];
  for (const p of parts) {
    if (p === "." || p === "") continue;
    if (p === "..") out.pop();
    else out.push(p);
  }
  return out.join("/");
}

export async function parseEpub(data: ArrayBuffer | Uint8Array, filename: string): Promise<ParsedBook> {
  const zip = await JSZip.loadAsync(data);
  const container = zip.file("META-INF/container.xml");
  if (!container) throw new Error("Not a valid EPUB (missing container.xml)");
  const containerXml = await container.async("string");
  const opfPath = attr(containerXml.match(/<rootfile\s[^>]*>/i)?.[0] ?? "", "full-path");
  if (!opfPath || !zip.file(opfPath)) throw new Error("Not a valid EPUB (missing package file)");
  const opf = await zip.file(opfPath)!.async("string");
  const baseDir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/")) : "";

  const title = xmlText(opf, "title") ?? fileTitle(filename);
  const author = xmlText(opf, "creator") ?? "Unknown author";

  const manifest = new Map<string, { href: string; mediaType: string; properties: string }>();
  for (const m of opf.matchAll(/<item\s[^>]*>/gi)) {
    const id = attr(m[0], "id");
    const href = attr(m[0], "href");
    if (id && href) {
      manifest.set(id, {
        href: resolvePath(baseDir, href),
        mediaType: attr(m[0], "media-type") ?? "",
        properties: attr(m[0], "properties") ?? "",
      });
    }
  }
  const spineIds: string[] = [];
  for (const m of opf.matchAll(/<itemref\s[^>]*>/gi)) {
    const idref = attr(m[0], "idref");
    if (idref) spineIds.push(idref);
  }
  if (spineIds.length === 0) throw new Error("EPUB has an empty spine");

  // Cover: EPUB3 properties="cover-image", else EPUB2 <meta name="cover">.
  let cover: ParsedBook["cover"];
  let coverItem = [...manifest.values()].find((i) => i.properties.includes("cover-image"));
  if (!coverItem) {
    const meta = opf.match(/<meta[^>]*name\s*=\s*"cover"[^>]*>/i)?.[0];
    const coverId = meta ? attr(meta, "content") : undefined;
    if (coverId) coverItem = manifest.get(coverId);
  }
  if (coverItem && zip.file(coverItem.href)) {
    const mime = coverItem.mediaType || imageMime(coverItem.href);
    if (mime?.startsWith("image/")) {
      cover = { data: await zip.file(coverItem.href)!.async("uint8array"), mime };
    }
  }

  const chapters: Chapter[] = [];
  for (const id of spineIds) {
    const item = manifest.get(id);
    if (!item || !/x?html/i.test(item.mediaType)) continue;
    const file = zip.file(item.href);
    if (!file) continue;
    const html = await file.async("string");
    const { heading, paragraphs } = htmlToParagraphs(html);
    const words = paragraphs.reduce((n, p) => n + p.split(/\s+/).length, 0);
    if (words < 25) continue; // cover/title/TOC pages
    const body =
      heading && paragraphs[0] === heading ? paragraphs.slice(1) : paragraphs;
    chapters.push({
      title: heading ?? `Chapter ${chapters.length + 1}`,
      paragraphs: body.length ? body : paragraphs,
    });
  }
  if (chapters.length === 0) throw new Error("No readable text found in this EPUB");
  return { title, author, chapters, cover };
}

export async function parseComicZip(
  data: ArrayBuffer | Uint8Array,
  filename: string,
): Promise<ParsedComic> {
  const zip = await JSZip.loadAsync(data);
  const names = Object.keys(zip.files)
    .filter((n) => !zip.files[n].dir && imageMime(n) && !n.includes("__MACOSX"))
    .sort(naturalCompare);
  if (names.length === 0) throw new Error("No page images found in this archive");
  const pages: ParsedComic["pages"] = [];
  for (const name of names) {
    pages.push({
      name,
      data: await zip.file(name)!.async("uint8array"),
      mime: imageMime(name)!,
    });
  }
  return { title: fileTitle(filename), pages };
}

/** What kind of import a file is, by extension (content is verified by parsers). */
export function importKind(filename: string): "epub" | "txt" | "pdf" | "cbz" | "zip" | null {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext === "epub" || ext === "txt" || ext === "pdf" || ext === "cbz" || ext === "zip") {
    return ext;
  }
  if (ext === "md") return "txt";
  return null;
}
