"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Chapter, PersonalItem } from "@/lib/types";
import {
  getBlob, getChapter, getChapterTitles, getItem, getPage, putItem, recordReadingSeconds,
} from "@/lib/client/db";
import { loadReaderPrefs, saveReaderPrefs, type ReaderPrefs } from "@/lib/client/settings";

export function ReaderClient({ id }: { id: string }) {
  const [item, setItem] = useState<PersonalItem | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    getItem(id).then((found) => {
      if (found) setItem(found);
      else setMissing(true);
    });
  }, [id]);

  // Reading-time heartbeat: 15s ticks while the tab is visible.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void recordReadingSeconds(15);
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  if (missing) {
    return (
      <div className="empty-state">
        <h1 className="page-title">Not on this device</h1>
        <p className="muted">
          This book is not in your on-device library. Imports do not sync
          between devices yet — import the file here, or restore a backup in
          Settings.
        </p>
        <Link className="btn btn-primary" href="/library">Go to My Books</Link>
      </div>
    );
  }
  if (!item) return <p className="muted">Opening…</p>;

  if (item.totalPages > 0) return <ComicReader item={item} />;
  if (item.pdfBlobId) return <PdfReader item={item} />;
  if (item.totalChapters > 0) return <NovelReader item={item} />;
  return (
    <div className="empty-state">
      <h1 className="page-title">{item.title}</h1>
      <p className="muted">
        This is a tracking entry — RakBaca does not host this title. Read or
        watch it on an official platform, or import your own file.
      </p>
      {item.externalLinks?.map((l) => (
        <p key={l.url}>
          <a className="btn btn-ghost" href={l.url} target="_blank" rel="noreferrer">
            {l.label} ↗
          </a>
        </p>
      ))}
      <Link className="btn btn-primary" href="/library">Back to My Books</Link>
    </div>
  );
}

async function saveProgress(item: PersonalItem, patch: Partial<PersonalItem>) {
  const next = { ...item, ...patch, lastReadAt: Date.now() };
  if (next.progressPercent >= 100) next.status = "finished";
  else if (next.progressPercent > 0) next.status = "reading";
  await putItem(next);
  return next;
}

/* ---------------- Novel ---------------- */

function NovelReader({ item: initial }: { item: PersonalItem }) {
  const [item, setItem] = useState(initial);
  const [chapterIndex, setChapterIndex] = useState(
    Math.min(initial.progressChapter, Math.max(0, initial.totalChapters - 1)),
  );
  const [chapter, setChapter] = useState<Chapter>();
  const [titles, setTitles] = useState<string[]>([]);
  const [showToc, setShowToc] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [prefs, setPrefs] = useState<ReaderPrefs>(() => loadReaderPrefs());
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getChapterTitles(item.id, item.totalChapters).then(setTitles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  const openChapter = useCallback(
    async (index: number) => {
      const clamped = Math.max(0, Math.min(index, item.totalChapters - 1));
      const ch = await getChapter(item.id, clamped);
      setChapter(ch ?? { title: `Chapter ${clamped + 1}`, paragraphs: ["(Chapter missing)"] });
      setChapterIndex(clamped);
      setShowToc(false);
      topRef.current?.scrollIntoView();
      const percent = ((clamped + 1) / item.totalChapters) * 100;
      setItem(await saveProgress(item, { progressChapter: clamped, progressPercent: percent }));
    },
    [item],
  );

  useEffect(() => {
    void openChapter(chapterIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") void openChapter(chapterIndex + 1);
      if (e.key === "ArrowLeft") void openChapter(chapterIndex - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chapterIndex, openChapter]);

  const updatePrefs = (patch: Partial<ReaderPrefs>) => setPrefs(saveReaderPrefs(patch));

  return (
    <div className={`reader reader-${prefs.theme}`} ref={topRef}>
      <ReaderBar title={item.title} subtitle={chapter?.title}>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setShowToc(!showToc)}>
          Chapters
        </button>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setShowPrefs(!showPrefs)}>
          Aa
        </button>
      </ReaderBar>
      {showPrefs && <NovelPrefs prefs={prefs} update={updatePrefs} />}
      {showToc && (
        <nav className="toc" aria-label="Chapters">
          {titles.map((t, i) => (
            <button key={i} type="button" className={i === chapterIndex ? "toc-item active" : "toc-item"}
              onClick={() => void openChapter(i)}>
              {i + 1}. {t}
            </button>
          ))}
        </nav>
      )}
      <article
        className="reader-body"
        style={{
          fontSize: prefs.fontSize,
          lineHeight: prefs.lineHeight,
          fontFamily: prefs.font === "serif" ? "var(--font-serif), Georgia, serif" : "var(--font-sans), system-ui, sans-serif",
        }}
      >
        <h1 className="reader-chapter-title">{chapter?.title}</h1>
        {chapter?.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      </article>
      <ReaderFooter
        label={`Chapter ${chapterIndex + 1} of ${item.totalChapters} · ${Math.round(((chapterIndex + 1) / item.totalChapters) * 100)}%`}
        percent={((chapterIndex + 1) / item.totalChapters) * 100}
        onPrev={chapterIndex > 0 ? () => void openChapter(chapterIndex - 1) : undefined}
        onNext={chapterIndex < item.totalChapters - 1 ? () => void openChapter(chapterIndex + 1) : undefined}
        nextLabel={chapterIndex >= item.totalChapters - 1 ? "Finished" : "Next chapter →"}
      />
    </div>
  );
}

export function NovelPrefs({
  prefs,
  update,
}: {
  prefs: ReaderPrefs;
  update: (patch: Partial<ReaderPrefs>) => void;
}) {
  return (
    <div className="prefs-panel">
      <label>
        Text size {prefs.fontSize}px
        <input type="range" min={15} max={26} value={prefs.fontSize}
          onChange={(e) => update({ fontSize: Number(e.target.value) })} />
      </label>
      <label>
        Line height {prefs.lineHeight.toFixed(2)}
        <input type="range" min={1.4} max={2.2} step={0.05} value={prefs.lineHeight}
          onChange={(e) => update({ lineHeight: Number(e.target.value) })} />
      </label>
      <div className="pill-row" aria-label="Reader font">
        {(["serif", "sans"] as const).map((f) => (
          <button key={f} type="button" className={prefs.font === f ? "pill active" : "pill"}
            onClick={() => update({ font: f })}>
            {f === "serif" ? "Serif" : "Sans"}
          </button>
        ))}
        {(["dark", "sepia", "light"] as const).map((t) => (
          <button key={t} type="button" className={prefs.theme === t ? "pill active" : "pill"}
            onClick={() => update({ theme: t })}>
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Comic ---------------- */

function ComicReader({ item: initial }: { item: PersonalItem }) {
  const [item, setItem] = useState(initial);
  const [urls, setUrls] = useState<(string | undefined)[]>(
    () => new Array(initial.totalPages).fill(undefined),
  );
  const [page, setPage] = useState(Math.min(initial.progressPage, initial.totalPages - 1));
  const [prefs, setPrefs] = useState<ReaderPrefs>(() => loadReaderPrefs());
  const [zoom, setZoom] = useState(1);
  const pageRefs = useRef<(HTMLElement | null)[]>([]);

  const loadPage = useCallback(
    async (index: number) => {
      if (index < 0 || index >= item.totalPages) return;
      const blob = await getPage(item.id, index);
      if (!blob) return;
      setUrls((prev) => {
        if (prev[index]) return prev;
        const next = [...prev];
        next[index] = URL.createObjectURL(blob);
        return next;
      });
    },
    [item.id, item.totalPages],
  );

  useEffect(() => {
    // Preload around the current page; the rest load as they scroll into view.
    for (let i = Math.max(0, page - 2); i < Math.min(item.totalPages, page + 6); i++) {
      void loadPage(i);
    }
  }, [page, loadPage, item.totalPages]);

  useEffect(() => {
    const created = urls;
    return () => created.forEach((u) => u && URL.revokeObjectURL(u));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goTo = useCallback(
    async (index: number) => {
      const clamped = Math.max(0, Math.min(index, item.totalPages - 1));
      setPage(clamped);
      const percent = ((clamped + 1) / item.totalPages) * 100;
      setItem(await saveProgress(item, { progressPage: clamped, progressPercent: percent }));
      if (prefs.comicMode === "vertical") {
        pageRefs.current[clamped]?.scrollIntoView({ behavior: "smooth" });
      }
    },
    [item, prefs.comicMode],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const forward = prefs.comicDir === "rtl" ? "ArrowLeft" : "ArrowRight";
      const back = prefs.comicDir === "rtl" ? "ArrowRight" : "ArrowLeft";
      if (e.key === forward) void goTo(page + 1);
      if (e.key === back) void goTo(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, goTo, prefs.comicDir]);

  const update = (patch: Partial<ReaderPrefs>) => setPrefs(saveReaderPrefs(patch));
  const fitClass = `comic-fit-${prefs.comicFit}`;

  return (
    <div className="reader reader-dark">
      <ReaderBar title={item.title} subtitle={`Page ${page + 1} of ${item.totalPages}`}>
        <div className="pill-row compact" aria-label="Comic mode">
          {(["vertical", "paged"] as const).map((m) => (
            <button key={m} type="button" className={prefs.comicMode === m ? "pill active" : "pill"}
              onClick={() => update({ comicMode: m })}>
              {m === "vertical" ? "Scroll" : "Paged"}
            </button>
          ))}
          {(["ltr", "rtl"] as const).map((d) => (
            <button key={d} type="button" className={prefs.comicDir === d ? "pill active" : "pill"}
              onClick={() => update({ comicDir: d })} aria-label={`Reading direction ${d.toUpperCase()}`}>
              {d.toUpperCase()}
            </button>
          ))}
          {(["width", "height", "original"] as const).map((f) => (
            <button key={f} type="button" className={prefs.comicFit === f ? "pill active" : "pill"}
              onClick={() => update({ comicFit: f })}>
              Fit {f}
            </button>
          ))}
          <button type="button" className="pill" onClick={() => setZoom(Math.max(0.5, zoom - 0.25))} aria-label="Zoom out">−</button>
          <button type="button" className="pill" onClick={() => setZoom(Math.min(3, zoom + 0.25))} aria-label="Zoom in">+</button>
        </div>
      </ReaderBar>

      {prefs.comicMode === "vertical" ? (
        <div className="comic-vertical">
          {urls.map((url, i) => (
            <figure
              key={i}
              ref={(el) => {
                pageRefs.current[i] = el;
              }}
              className="comic-page"
              data-index={i}
            >
              {url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={`Page ${i + 1}`} className={fitClass}
                  style={{ transform: `scale(${zoom})` }} loading="lazy"
                  onLoad={() => {
                    if (i === page) void loadPage(i + 3);
                  }} />
              ) : (
                <button type="button" className="comic-placeholder" onClick={() => void loadPage(i)}>
                  Load page {i + 1}
                </button>
              )}
              <figcaption className="muted small">{i + 1} / {item.totalPages}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div className="comic-paged">
          <button type="button" className="comic-zone left" aria-label="Previous page"
            onClick={() => void goTo(prefs.comicDir === "rtl" ? page + 1 : page - 1)} />
          {urls[page] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={urls[page]} alt={`Page ${page + 1}`} className={fitClass}
              style={{ transform: `scale(${zoom})` }} />
          ) : (
            <p className="muted">Loading page…</p>
          )}
          <button type="button" className="comic-zone right" aria-label="Next page"
            onClick={() => void goTo(prefs.comicDir === "rtl" ? page - 1 : page + 1)} />
        </div>
      )}

      <ReaderFooter
        label={`Page ${page + 1} of ${item.totalPages}`}
        percent={((page + 1) / item.totalPages) * 100}
        onPrev={page > 0 ? () => void goTo(page - 1) : undefined}
        onNext={page < item.totalPages - 1 ? () => void goTo(page + 1) : undefined}
        nextLabel={page >= item.totalPages - 1 ? "Finished" : "Next page →"}
      />
    </div>
  );
}

/* ---------------- PDF (no text layer) ---------------- */

function PdfReader({ item }: { item: PersonalItem }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let objectUrl: string | undefined;
    if (item.pdfBlobId) {
      getBlob(item.pdfBlobId).then(async (blob) => {
        if (blob) {
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
          await saveProgress(item, { progressPercent: Math.max(item.progressPercent, 1) });
        }
      });
    }
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  return (
    <div className="reader reader-dark">
      <ReaderBar title={item.title} subtitle="PDF — no extractable text, embedded viewer" />
      {url ? (
        <iframe className="pdf-frame" src={url} title={`PDF: ${item.title}`} />
      ) : (
        <p className="muted">Loading PDF…</p>
      )}
    </div>
  );
}

/* ---------------- shared chrome ---------------- */

export function ReaderBar({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="reader-bar">
      <Link href="/library" className="btn btn-ghost btn-small">← My Books</Link>
      <div className="reader-bar-title">
        <strong>{title}</strong>
        {subtitle && <span className="muted small">{subtitle}</span>}
      </div>
      <div className="reader-bar-actions">{children}</div>
    </div>
  );
}

export function ReaderFooter({
  label,
  percent,
  onPrev,
  onNext,
  nextLabel,
  prevHref,
  nextHref,
}: {
  label: string;
  percent: number;
  onPrev?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  prevHref?: string;
  nextHref?: string;
}) {
  return (
    <div className="reader-footer">
      <div className="progress-track" aria-hidden>
        <div className="progress-fill" style={{ width: `${Math.min(100, percent)}%` }} />
      </div>
      <div className="reader-footer-row">
        {prevHref ? (
          <Link className="btn btn-ghost" href={prevHref}>← Previous</Link>
        ) : (
          <button type="button" className="btn btn-ghost" disabled={!onPrev} onClick={onPrev}>
            ← Previous
          </button>
        )}
        <span className="muted">{label}</span>
        {nextHref ? (
          <Link className="btn btn-primary" href={nextHref}>{nextLabel ?? "Next →"}</Link>
        ) : (
          <button type="button" className="btn btn-primary" disabled={!onNext} onClick={onNext}>
            {nextLabel ?? "Next →"}
          </button>
        )}
      </div>
    </div>
  );
}
