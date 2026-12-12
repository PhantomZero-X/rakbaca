import type { Chapter } from "./types";

/** Pure text helpers shared by server catalog parsing, client importers and tests. */

export function stripGutenbergBoilerplate(raw: string): string {
  let text = raw.replace(/\r\n?/g, "\n");
  const start = text.search(
    /\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\n/i,
  );
  if (start >= 0) {
    const nl = text.indexOf("\n", start);
    text = text.slice(nl + 1);
  }
  const end = text.search(
    /\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK/i,
  );
  if (end >= 0) text = text.slice(0, end);
  return text.trim();
}

const HEADING_RE =
  /^\s*(CHAPTER|Chapter|LETTER|Letter|BOOK|Book|PART|Part|CANTO|Canto|STAVE|Stave|ACT|Act|SCENE|Scene)\s+([IVXLCDM]+|\d+|THE\s+\w+|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|ELEVEN|TWELVE)\b[.:]?\s*(.*)$/;

function toParagraphs(block: string): string[] {
  return block
    .split(/\n\s*\n/)
    .map((p) =>
      p
        .split("\n")
        .map((l) => l.trim())
        .join(" ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(
      (p) =>
        p.length > 0 &&
        !/^\[Illustration/i.test(p) &&
        !/^\(Illustration/i.test(p),
    );
}

function wordCount(paragraphs: string[]): number {
  return paragraphs.reduce((n, p) => n + p.split(/\s+/).length, 0);
}

/**
 * Split a full book text into chapters. Heading-based when the book has real
 * chapter headings; otherwise chunked into ~5,000-word parts. Table-of-contents
 * listings collapse because their segments are tiny and get merged/dropped.
 */
export function splitIntoChapters(rawText: string): Chapter[] {
  const text = rawText.replace(/\r\n?/g, "\n").trim();
  if (!text) return [];
  const lines = text.split("\n");
  const segments: { title: string; body: string[] }[] = [];
  let current: { title: string; body: string[] } = { title: "", body: [] };
  for (const line of lines) {
    const m = line.match(HEADING_RE);
    // Story-collection headings: "I. A SCANDAL IN BOHEMIA"
    const story = line.trim().match(/^([IVXL]{1,6})\.\s+([A-Z][A-Z ,’'’\-]{4,64})$/);
    // A heading line is short; a sentence starting with "Chapter" is not.
    if (m && line.trim().length <= 90) {
      segments.push(current);
      const rest = (m[3] || "").trim().replace(/^[\]\[).:\s]+/, "").replace(/[\]\[]+$/, "").trim();
      current = {
        title: `${capitalize(m[1])} ${m[2]}${rest ? ` — ${titleCase(rest)}` : ""}`,
        body: [],
      };
    } else if (story && !m) {
      segments.push(current);
      current = { title: titleCase(story[2].trim()), body: [] };
    } else {
      current.body.push(line);
    }
  }
  segments.push(current);

  const chapters: Chapter[] = [];
  for (const seg of segments) {
    const paragraphs = toParagraphs(seg.body.join("\n"));
    const words = wordCount(paragraphs);
    if (words < 60) {
      // Front matter / TOC fragments: keep only if it is real prose before ch.1
      if (chapters.length === 0 && words >= 120) {
        chapters.push({ title: seg.title || "Opening", paragraphs });
      } else if (chapters.length > 0 && words > 0 && seg.title === "") {
        chapters[chapters.length - 1].paragraphs.push(...paragraphs);
      }
      continue;
    }
    chapters.push({
      title: seg.title || (chapters.length === 0 ? "Opening" : `Part ${chapters.length + 1}`),
      paragraphs,
    });
  }

  // Drop illustrated-edition front matter (publisher page, illustration
  // list) when real chapter 1 follows it.
  if (
    chapters.length >= 3 &&
    chapters[0].title === "Opening" &&
    /^(Chapter|Letter) (1|I)\b/.test(chapters[1].title) &&
    /illustration|contents|publisher|copyright/i.test(
      chapters[0].paragraphs.join(" ").slice(0, 3000),
    )
  ) {
    chapters.shift();
  }

  if (chapters.length >= 3) return chapters;

  // Fallback: chunk by words. Oversized single paragraphs (no blank lines)
  // are pre-split so chunking still works.
  const paragraphs: string[] = [];
  for (const p of toParagraphs(text)) {
    const words = p.split(/\s+/);
    if (words.length <= 2500) {
      paragraphs.push(p);
    } else {
      for (let i = 0; i < words.length; i += 2500) {
        paragraphs.push(words.slice(i, i + 2500).join(" "));
      }
    }
  }
  const total = wordCount(paragraphs);
  if (total <= 6000) {
    return [{ title: "Full text", paragraphs }];
  }
  const chunked: Chapter[] = [];
  let buf: string[] = [];
  let bufWords = 0;
  for (const p of paragraphs) {
    buf.push(p);
    bufWords += p.split(/\s+/).length;
    if (bufWords >= 5000) {
      chunked.push({ title: `Part ${chunked.length + 1}`, paragraphs: buf });
      buf = [];
      bufWords = 0;
    }
  }
  if (buf.length) {
    if (chunked.length && bufWords < 800) {
      chunked[chunked.length - 1].paragraphs.push(...buf);
    } else {
      chunked.push({ title: `Part ${chunked.length + 1}`, paragraphs: buf });
    }
  }
  return chunked;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

function titleCase(s: string): string {
  if (s !== s.toUpperCase()) return s;
  return s
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  mdash: "—", ndash: "–", hellip: "…", rsquo: "’", lsquo: "‘",
  rdquo: "”", ldquo: "“", eacute: "é", egrave: "è", agrave: "à",
  ccedil: "ç", ouml: "ö", uuml: "ü", auml: "ä", szlig: "ß",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (whole, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const n = parseInt(body.slice(2), 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
    }
    if (body.startsWith("#")) {
      const n = parseInt(body.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[body] ?? whole;
  });
}

/**
 * Convert XHTML/HTML (from an EPUB spine document) to plain paragraphs.
 * Deliberately regex-based and text-only: imported markup is never injected
 * into the page, so a hostile EPUB cannot run script through the reader.
 */
export function htmlToParagraphs(html: string): { heading?: string; paragraphs: string[] } {
  let s = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  let heading: string | undefined;
  const h = s.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i);
  if (h) {
    const t = decodeEntities(h[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (t && t.length <= 120) heading = t;
  }
  s = s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote|section|article|tr)>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ");
  const paragraphs = decodeEntities(s)
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 0);
  return { heading, paragraphs };
}

export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

export function estimateMinutes(chapters: Chapter[]): number {
  const words = chapters.reduce((n, c) => n + wordCount(c.paragraphs), 0);
  return Math.max(1, Math.round(words / 220));
}

/** Consecutive-day streak ending today (or yesterday, if today not read yet). */
export function computeStreak(activeDates: Set<string>, today: string): number {
  const dayMs = 86_400_000;
  let cursor = Date.parse(today + "T00:00:00Z");
  if (!activeDates.has(today)) cursor -= dayMs;
  let streak = 0;
  while (activeDates.has(new Date(cursor).toISOString().slice(0, 10))) {
    streak++;
    cursor -= dayMs;
  }
  return streak;
}

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
