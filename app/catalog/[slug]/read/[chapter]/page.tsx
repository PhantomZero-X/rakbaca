import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalogWork } from "@/lib/catalog";
import { loadCatalogWork } from "@/lib/gutenberg";
import { PublicReaderClient } from "@/components/PublicReaderClient";
import { SITE_URL } from "@/lib/site";

// True SSR: chapter text is rendered on the server per request (the
// Gutenberg fetch itself is cached), so crawlers and first paint get the
// full chapter without client JavaScript.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; chapter: string }>;
}): Promise<Metadata> {
  const { slug, chapter } = await params;
  const work = getCatalogWork(slug);
  if (!work) return { title: "Not found" };
  const n = Number(chapter);
  return {
    title: `${work.title} — chapter ${n}`,
    description: `Read chapter ${n} of ${work.title} by ${work.author}, free and complete (public domain).`,
    alternates: { canonical: `${SITE_URL}/catalog/${slug}/read/${n}` },
    openGraph: { type: "article", title: `${work.title} · chapter ${n}` },
  };
}

export default async function CatalogChapterPage({
  params,
}: {
  params: Promise<{ slug: string; chapter: string }>;
}) {
  const { slug, chapter } = await params;
  const work = getCatalogWork(slug);
  if (!work) notFound();
  const n = Number(chapter);
  if (!Number.isInteger(n) || n < 1) notFound();

  let loaded;
  try {
    loaded = await loadCatalogWork(slug);
  } catch {
    return (
      <div className="empty-state">
        <h1 className="page-title">Gutenberg is unreachable</h1>
        <p className="muted">
          The full text of {work.title} is fetched live from Project
          Gutenberg and it did not answer. Try again shortly, or read it at
          the source.
        </p>
        <Link className="btn btn-primary" href={`/catalog/${slug}`}>Back to {work.title}</Link>
      </div>
    );
  }
  if (!loaded || n > loaded.chapters.length) notFound();
  const ch = loaded.chapters[n - 1];

  return (
    <>
      <p className="muted small">
        <Link href={`/catalog/${slug}`}>{work.title}</Link> · {work.author} · public domain
      </p>
      <PublicReaderClient
        slug={slug}
        bookTitle={work.title}
        author={work.author}
        coverUrl={`https://www.gutenberg.org/cache/epub/${work.gutenbergId}/pg${work.gutenbergId}.cover.medium.jpg`}
        chapterTitle={ch.title}
        paragraphs={ch.paragraphs}
        chapterIndex={n - 1}
        totalChapters={loaded.chapters.length}
      />
    </>
  );
}
