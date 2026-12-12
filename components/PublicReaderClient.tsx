"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { listItems, newId, putItem, recordReadingSeconds } from "@/lib/client/db";
import { loadReaderPrefs, saveReaderPrefs, type ReaderPrefs } from "@/lib/client/settings";
import { NovelPrefs, ReaderBar, ReaderFooter } from "./ReaderClient";

/**
 * Controls + progress tracking around server-rendered public-domain text.
 * Paragraphs arrive as props from the SSR page (crawlable, no client fetch).
 */
export function PublicReaderClient({
  slug,
  bookTitle,
  author,
  coverUrl,
  chapterTitle,
  paragraphs,
  chapterIndex,
  totalChapters,
}: {
  slug: string;
  bookTitle: string;
  author: string;
  coverUrl: string;
  chapterTitle: string;
  paragraphs: string[];
  chapterIndex: number;
  totalChapters: number;
}) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<ReaderPrefs>(() => loadReaderPrefs());
  const [showPrefs, setShowPrefs] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void recordReadingSeconds(15);
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  // Record progress on the shelf (creating the entry on first read).
  useEffect(() => {
    (async () => {
      const items = await listItems();
      const existing = items.find((i) => i.kind === "catalog" && i.sourceRef === slug);
      const percent = ((chapterIndex + 1) / totalChapters) * 100;
      await putItem({
        id: existing?.id ?? newId(),
        kind: "catalog",
        title: bookTitle,
        author,
        type: "novel",
        language: existing?.language ?? "English",
        group: existing?.group ?? "Classics",
        status: percent >= 100 ? "finished" : "reading",
        favorite: existing?.favorite ?? false,
        coverUrl,
        sourceRef: slug,
        totalChapters,
        totalPages: 0,
        progressChapter: chapterIndex,
        progressPage: 0,
        progressPercent: Math.max(existing?.progressPercent ?? 0, percent),
        createdAt: existing?.createdAt ?? Date.now(),
        lastReadAt: Date.now(),
      });
    })();
  }, [slug, bookTitle, author, coverUrl, chapterIndex, totalChapters]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && chapterIndex < totalChapters - 1) {
        router.push(`/catalog/${slug}/read/${chapterIndex + 2}`);
      }
      if (e.key === "ArrowLeft" && chapterIndex > 0) {
        router.push(`/catalog/${slug}/read/${chapterIndex}`);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chapterIndex, totalChapters, slug, router]);

  const update = (patch: Partial<ReaderPrefs>) => setPrefs(saveReaderPrefs(patch));

  return (
    <div className={`reader reader-${prefs.theme}`}>
      <ReaderBar title={bookTitle} subtitle={chapterTitle}>
        <button type="button" className="btn btn-ghost btn-small"
          onClick={() => setShowPrefs(!showPrefs)}>
          Aa
        </button>
      </ReaderBar>
      {showPrefs && <NovelPrefs prefs={prefs} update={update} />}
      <article
        className="reader-body"
        style={{
          fontSize: prefs.fontSize,
          lineHeight: prefs.lineHeight,
          fontFamily:
            prefs.font === "serif"
              ? "var(--font-serif), Georgia, serif"
              : "var(--font-sans), system-ui, sans-serif",
        }}
      >
        <h1 className="reader-chapter-title">{chapterTitle}</h1>
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </article>
      <ReaderFooter
        label={`Chapter ${chapterIndex + 1} of ${totalChapters}`}
        percent={((chapterIndex + 1) / totalChapters) * 100}
        prevHref={chapterIndex > 0 ? `/catalog/${slug}/read/${chapterIndex}` : undefined}
        nextHref={
          chapterIndex < totalChapters - 1
            ? `/catalog/${slug}/read/${chapterIndex + 2}`
            : undefined
        }
        nextLabel={chapterIndex >= totalChapters - 1 ? "Finished" : "Next chapter →"}
      />
    </div>
  );
}
