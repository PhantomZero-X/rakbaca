import { getCatalogWork } from "./catalog";
import { splitIntoChapters, stripGutenbergBoilerplate, estimateMinutes } from "./text";
import type { CatalogWork, Chapter } from "./types";

export interface LoadedWork {
  work: CatalogWork;
  chapters: Chapter[];
  minutes: number;
  words: number;
}

const memo = new Map<string, { at: number; value: LoadedWork }>();
const TTL = 6 * 60 * 60 * 1000;

async function fetchText(id: number): Promise<string> {
  const urls = [
    `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`,
    `https://www.gutenberg.org/files/${id}/${id}-0.txt`,
    `https://www.gutenberg.org/files/${id}/${id}-8.txt`,
  ];
  let lastError: unknown;
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "RakBaca/0.1 (public-domain reader)" },
        next: { revalidate: 86400 },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`Gutenberg ${res.status}`);
      const text = await res.text();
      if (text.length < 500) throw new Error("Gutenberg text too short");
      return text;
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Gutenberg fetch failed");
}

/**
 * Load a public-domain work's full text server-side, strip the Gutenberg
 * license header/footer, and parse it into chapters. Cached in-process and
 * via Next's data cache. Returns null for unknown slugs; throws only if
 * Gutenberg is unreachable (callers render a graceful error state).
 */
export async function loadCatalogWork(slug: string): Promise<LoadedWork | null> {
  const work = getCatalogWork(slug);
  if (!work) return null;
  const hit = memo.get(slug);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const raw = await fetchText(work.gutenbergId);
  const chapters = splitIntoChapters(stripGutenbergBoilerplate(raw));
  const words = chapters.reduce(
    (n, c) => n + c.paragraphs.reduce((m, p) => m + p.split(/\s+/).length, 0),
    0,
  );
  const value: LoadedWork = { work, chapters, minutes: estimateMinutes(chapters), words };
  memo.set(slug, { at: Date.now(), value });
  return value;
}
