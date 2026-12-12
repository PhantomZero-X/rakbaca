import type { Metadata } from "next";
import Link from "next/link";
import { CATALOG, gutenbergCoverUrl } from "@/lib/catalog";
import { CURATED } from "@/lib/discovery";
import { Cover } from "@/components/Cover";
import { HomeClient } from "@/components/HomeClient";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: SITE_URL },
};

const STARTER_SLUGS = ["pride-and-prejudice", "frankenstein", "alice-in-wonderland", "the-count-of-monte-cristo"];

export default function HomePage() {
  const starters = CATALOG.filter((w) => STARTER_SLUGS.includes(w.slug)).map((w) => ({
    slug: w.slug,
    title: w.title,
    author: w.author,
    coverUrl: gutenbergCoverUrl(w.gutenbergId),
  }));
  const classics = CATALOG.slice(0, 12);
  const trending = CURATED.slice(0, 10);

  return (
    <>
      <HomeClient starters={starters} />

      <section aria-label="Free public-domain classics">
        <h2 className="section-title">Free classics, read in full</h2>
        <p className="muted section-sub">
          Complete public-domain novels from Project Gutenberg — no account, no paywall.{" "}
          <Link href="/catalog">Browse all {CATALOG.length}</Link>
        </p>
        <div className="cover-row">
          {classics.map((w) => (
            <Link key={w.slug} href={`/catalog/${w.slug}`} className="row-card">
              <Cover title={w.title} author={w.author} coverUrl={gutenbergCoverUrl(w.gutenbergId)} />
              <span className="row-card-title">{w.title}</span>
              <span className="muted small">{w.author} · {w.year}</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="Discover manga manhwa donghua and Indonesian novels">
        <h2 className="section-title">Discover &amp; track</h2>
        <p className="muted section-sub">
          Manga, manhwa, manhua, donghua and Indonesian novels — metadata,
          official links and shelf tracking.{" "}
          <Link href="/discover">Open Discover</Link>
        </p>
        <div className="cover-row">
          {trending.map((item) => (
            <Link key={item.id} href={`/discover/${item.source}/${item.id}`} className="row-card">
              <Cover title={item.title} author={item.author} coverUrl={item.coverUrl} />
              <span className="row-card-title">{item.title}</span>
              <span className="muted small">{item.type} · {item.origin}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
