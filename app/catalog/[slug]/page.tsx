import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATALOG, getCatalogWork, gutenbergCoverUrl, gutenbergPageUrl } from "@/lib/catalog";
import { loadCatalogWork } from "@/lib/gutenberg";
import { Cover } from "@/components/Cover";
import { AddToShelf } from "@/components/AddToShelf";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const revalidate = 86400;

export function generateStaticParams() {
  return CATALOG.map((w) => ({ slug: w.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const work = getCatalogWork(slug);
  if (!work) return { title: "Not found" };
  const url = `${SITE_URL}/catalog/${work.slug}`;
  return {
    title: `${work.title} by ${work.author} — read free online`,
    description: `${work.blurb} Read the complete public-domain text free on ${SITE_NAME}.`,
    alternates: { canonical: url },
    openGraph: {
      type: "book",
      title: `${work.title} — ${work.author}`,
      description: work.blurb,
      url,
      images: [gutenbergCoverUrl(work.gutenbergId)],
    },
    twitter: { card: "summary_large_image", title: work.title, description: work.blurb },
  };
}

export default async function CatalogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const work = getCatalogWork(slug);
  if (!work) notFound();

  let loaded = null;
  let loadError = false;
  try {
    loaded = await loadCatalogWork(slug);
  } catch {
    loadError = true;
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: work.title,
    author: { "@type": "Person", name: work.author },
    datePublished: String(work.year),
    inLanguage: "en",
    genre: work.genres,
    isAccessibleForFree: true,
    url: `${SITE_URL}/catalog/${work.slug}`,
    image: gutenbergCoverUrl(work.gutenbergId),
    numberOfPages: loaded ? Math.round(loaded.words / 300) : undefined,
  };

  return (
    <article>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="detail-head">
        <div className="detail-cover">
          <Cover title={work.title} author={work.author} coverUrl={gutenbergCoverUrl(work.gutenbergId)} />
        </div>
        <div className="detail-body">
          <p className="eyebrow">Public domain · read in full</p>
          <h1>{work.title}</h1>
          <p className="muted italic" style={{ fontSize: "1.1rem" }}>{work.author} · {work.year}</p>
          <p className="synopsis">{work.blurb}</p>
          <div className="meta-chips">
            {work.genres.map((g) => (
              <span key={g} className="chip">{g}</span>
            ))}
          </div>
          <table className="meta-table">
            <tbody>
              <tr><th>Origin</th><td>{work.origin}</td></tr>
              <tr><th>Language</th><td>{work.language}</td></tr>
              {loaded && (
                <>
                  <tr><th>Chapters</th><td>{loaded.chapters.length}</td></tr>
                  <tr><th>Length</th><td>{loaded.words.toLocaleString()} words · about {Math.round(loaded.minutes / 60 * 10) / 10} hours</td></tr>
                </>
              )}
              <tr>
                <th>Source</th>
                <td>
                  <a href={gutenbergPageUrl(work.gutenbergId)} target="_blank" rel="noreferrer">
                    Project Gutenberg #{work.gutenbergId}
                  </a>
                </td>
              </tr>
            </tbody>
          </table>
          <div className="btn-row">
            <Link className="btn btn-primary" href={`/catalog/${work.slug}/read/1`}>
              Start reading
            </Link>
            <AddToShelf
              seed={{
                title: work.title,
                author: work.author,
                type: "novel",
                language: work.language,
                group: "Classics",
                kind: "catalog",
                sourceRef: work.slug,
                coverUrl: gutenbergCoverUrl(work.gutenbergId),
                totalChapters: loaded?.chapters.length ?? 0,
              }}
            />
          </div>
        </div>
      </div>

      <h2 className="section-title">Chapters</h2>
      {loadError ? (
        <p className="notice">
          Project Gutenberg is unreachable right now, so the chapter list
          cannot load. The book itself is still free at the source link above —
          try again in a bit.
        </p>
      ) : (
        <nav className="chapter-list" aria-label="Chapters">
          {loaded!.chapters.map((ch, i) => (
            <Link key={i} className="chapter-link" href={`/catalog/${work.slug}/read/${i + 1}`}>
              <span>{i + 1}. {ch.title}</span>
              <span className="muted small">
                {Math.max(1, Math.round(ch.paragraphs.join(" ").split(/\s+/).length / 220))} min
              </span>
            </Link>
          ))}
        </nav>
      )}
    </article>
  );
}
