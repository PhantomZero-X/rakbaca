import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { discoveryDetail } from "@/lib/discovery";
import { TYPE_LABELS } from "@/lib/types";
import { Cover } from "@/components/Cover";
import { AddToShelf } from "@/components/AddToShelf";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ source: string; id: string }>;
}): Promise<Metadata> {
  const { source, id } = await params;
  const item = await discoveryDetail(source, id);
  if (!item) return { title: "Not found" };
  return {
    title: `${item.title} — ${TYPE_LABELS[item.type]} (${item.origin})`,
    description:
      item.synopsis?.slice(0, 160) ??
      `${item.title}: metadata, official links and shelf tracking on RakBaca.`,
    alternates: { canonical: `${SITE_URL}/discover/${source}/${id}` },
    openGraph: {
      title: item.title,
      description: item.synopsis?.slice(0, 200),
      images: item.coverUrl ? [item.coverUrl] : undefined,
    },
  };
}

export default async function DiscoveryDetailPage({
  params,
}: {
  params: Promise<{ source: string; id: string }>;
}) {
  const { source, id } = await params;
  const item = await discoveryDetail(source, id);
  if (!item) notFound();

  const isDonghua = item.type === "donghua";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": isDonghua ? "TVSeries" : "Book",
    name: item.title,
    author: item.author ? { "@type": "Person", name: item.author } : undefined,
    genre: item.genres,
    inLanguage: item.language,
    datePublished: item.year ? String(item.year) : undefined,
    image: item.coverUrl,
    url: `${SITE_URL}/discover/${source}/${id}`,
  };

  return (
    <article>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <p className="muted small">
        <Link href="/discover">Discover</Link> · {TYPE_LABELS[item.type]} · {item.origin}
      </p>
      <div className="detail-head">
        <div className="detail-cover">
          <Cover title={item.title} author={item.author} coverUrl={item.coverUrl} />
        </div>
        <div className="detail-body">
          <p className="eyebrow">
            {TYPE_LABELS[item.type]} · {item.origin}
            {item.status ? ` · ${item.status}` : ""}
          </p>
          <h1>{item.title}</h1>
          {item.nativeTitle && <p className="muted">{item.nativeTitle}</p>}
          {item.author && <p className="muted italic" style={{ fontSize: "1.05rem" }}>{item.author}</p>}
          {item.synopsis && <p className="synopsis">{item.synopsis}</p>}
          <div className="meta-chips">
            {item.genres.map((g) => (
              <span key={g} className="chip">{g}</span>
            ))}
          </div>
          <table className="meta-table">
            <tbody>
              <tr><th>Language</th><td>{item.language}</td></tr>
              {item.year && <tr><th>First released</th><td>{item.year}</td></tr>}
              {item.chapters && <tr><th>Chapters</th><td>{item.chapters}</td></tr>}
              {item.episodes && <tr><th>Episodes</th><td>{item.episodes}</td></tr>}
              {item.score && <tr><th>Score</th><td>★ {item.score.toFixed(1)} / 10</td></tr>}
              <tr>
                <th>Metadata</th>
                <td>
                  {item.source === "anilist"
                    ? "AniList"
                    : item.source === "openlibrary"
                      ? "Open Library"
                      : "RakBaca curated"}
                </td>
              </tr>
            </tbody>
          </table>

          <p className="notice">
            {isDonghua
              ? "Donghua episodes are not hosted here. Track your episode progress on your shelf and watch on an official platform below."
              : "Chapters are not hosted here — this title is still under copyright. Read it on an official platform below, track it on your shelf, or import a file you own."}
          </p>

          <div className="btn-row">
            <AddToShelf
              seed={{
                title: item.title,
                author: item.author ?? "Unknown author",
                type: item.type,
                language: item.language,
                group:
                  item.type === "donghua"
                    ? "Donghua watchlist"
                    : item.origin === "Indonesia"
                      ? "Indonesian novels"
                      : `${TYPE_LABELS[item.type]} tracking`,
                kind: "discovery",
                sourceRef: `${item.source}:${item.id}`,
                coverUrl: item.coverUrl,
                totalChapters: item.chapters ?? 0,
                totalEpisodes: item.episodes,
                externalLinks: item.externalLinks,
              }}
            />
            {item.externalLinks.map((l) => (
              <a key={l.url} className="btn btn-ghost" href={l.url}
                target="_blank" rel="noreferrer">
                {l.label} ↗
              </a>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
