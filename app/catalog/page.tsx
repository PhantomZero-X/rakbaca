import type { Metadata } from "next";
import Link from "next/link";
import { CATALOG, gutenbergCoverUrl } from "@/lib/catalog";
import { Cover } from "@/components/Cover";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Free public-domain classics — read complete novels online",
  description:
    "Complete public-domain novels from Project Gutenberg: Austen, Shelley, Dickens, Dumas, Dostoevsky and more. Read every chapter free on RakBaca.",
  alternates: { canonical: `${SITE_URL}/catalog` },
};

export default function CatalogPage() {
  const genres = [...new Set(CATALOG.flatMap((w) => w.genres))].sort();
  return (
    <section aria-label="Public-domain catalog">
      <h1 className="page-title">Free classics</h1>
      <p className="muted" style={{ maxWidth: "68ch", lineHeight: 1.7 }}>
        {CATALOG.length} verified public-domain works, fetched in full from
        Project Gutenberg and readable chapter by chapter. This is the only
        complete copyrighted-era text RakBaca hosts — because nobody owns it
        anymore. For modern novels, manga, manhwa and donghua, use{" "}
        <Link href="/discover">Discover</Link> for official links or import
        your own files.
      </p>
      <div className="meta-chips" aria-label="Genres in the catalog">
        {genres.map((g) => (
          <span key={g} className="chip">{g}</span>
        ))}
      </div>
      <div className="discover-grid">
        {CATALOG.map((w) => (
          <Link key={w.slug} href={`/catalog/${w.slug}`} className="discover-card">
            <Cover title={w.title} author={w.author} coverUrl={gutenbergCoverUrl(w.gutenbergId)} />
            <span className="row-card-title">{w.title}</span>
            <span className="muted small">{w.author} · {w.year}</span>
            <span className="meta-chips">
              <span className="chip chip-accent">Read free</span>
              {w.genres.slice(0, 2).map((g) => (
                <span key={g} className="chip">{g}</span>
              ))}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
