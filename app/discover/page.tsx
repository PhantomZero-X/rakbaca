import type { Metadata } from "next";
import Link from "next/link";
import { discover, GENRES } from "@/lib/discovery";
import type { WorkType } from "@/lib/types";
import { TYPE_LABELS } from "@/lib/types";
import { Cover } from "@/components/Cover";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Discover manga, manhwa, manhua, donghua & Indonesian novels",
  description:
    "Browse and track manga (Japan), manhwa (Korea), manhua and donghua (China), web/light novels and Indonesian novels — with official reading/watching links.",
  alternates: { canonical: `${SITE_URL}/discover` },
};

const TYPES: { key: WorkType | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "manga", label: "Manga · JP" },
  { key: "manhwa", label: "Manhwa · KR" },
  { key: "manhua", label: "Manhua · CN" },
  { key: "donghua", label: "Donghua · CN" },
  { key: "novel", label: "Novels · ID + web" },
];

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; genre?: string; status?: string }>;
}) {
  const sp = await searchParams;
  const type = (TYPES.some((t) => t.key === sp.type) ? sp.type : "all") as WorkType | "all";
  const { items, liveSources } = await discover({
    q: sp.q?.trim() || undefined,
    type,
    genre: sp.genre || undefined,
    status: sp.status || undefined,
  });

  const hrefFor = (t: string) => {
    const params = new URLSearchParams();
    if (t !== "all") params.set("type", t);
    if (sp.q) params.set("q", sp.q);
    const qs = params.toString();
    return qs ? `/discover?${qs}` : "/discover";
  };

  return (
    <section aria-label="Discover">
      <h1 className="page-title">Discover</h1>
      <p className="muted" style={{ maxWidth: "68ch", lineHeight: 1.7 }}>
        Foreign and Indonesian titles with official links and shelf tracking.
        RakBaca does not host copyrighted chapters or episodes — read/watch on
        the official platform, or import files you own into My Books.
      </p>

      <nav className="type-tabs" aria-label="Content type">
        {TYPES.map((t) => (
          <Link key={t.key} href={hrefFor(t.key)}
            className={type === t.key ? "pill active" : "pill"}
            aria-current={type === t.key ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>

      <form className="filter-form" method="get" action="/discover" role="search">
        {type !== "all" && <input type="hidden" name="type" value={type} />}
        <label className="search-box">
          <span aria-hidden>⌕</span>
          <input type="search" name="q" placeholder="Search titles or authors…"
            defaultValue={sp.q ?? ""} aria-label="Search discovery" />
        </label>
        <label>
          <span className="sr-only">Genre</span>
          <select name="genre" defaultValue={sp.genre ?? ""}>
            <option value="">Any genre</option>
            {GENRES.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select name="status" defaultValue={sp.status ?? ""}>
            <option value="">Any status</option>
            <option value="RELEASING">Releasing</option>
            <option value="FINISHED">Finished</option>
            <option value="NOT_YET_RELEASED">Not yet released</option>
          </select>
        </label>
        <button type="submit" className="btn btn-primary">Search</button>
      </form>

      <p className="muted small" aria-live="polite">
        {items.length} titles
        {liveSources.length > 0
          ? ` · live data from ${liveSources.join(" + ")}`
          : " · live sources unreachable, showing curated picks"}
      </p>

      {items.length === 0 ? (
        <div className="empty-state">
          <h2>Nothing found</h2>
          <p className="muted">
            No titles match. Try a shorter search, or clear the genre/status
            filters.
          </p>
          <Link className="btn btn-ghost" href="/discover">Clear filters</Link>
        </div>
      ) : (
        <div className="discover-grid">
          {items.map((item) => (
            <Link key={`${item.source}:${item.id}`}
              href={`/discover/${item.source}/${item.id}`} className="discover-card">
              <Cover title={item.title} author={item.author} coverUrl={item.coverUrl} />
              <span className="row-card-title">{item.title}</span>
              <span className="muted small">
                {TYPE_LABELS[item.type]} · {item.origin}
                {item.year ? ` · ${item.year}` : ""}
                {item.score ? ` · ★ ${item.score.toFixed(1)}` : ""}
              </span>
              {item.author && <span className="muted small">{item.author}</span>}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
