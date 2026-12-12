import type { DiscoveryItem, WorkType } from "./types";

/**
 * Discovery = metadata + official links only. Nothing copyrighted is hosted
 * or proxied here. Sources:
 *  - AniList GraphQL (manga JP, manhwa KR, manhua/donghua CN, novels)
 *  - Open Library (Indonesian novels/books)
 *  - A small curated fallback so the page is never empty when an API is
 *    down or rate-limiting. Curated entries carry no copied covers/synopses;
 *    blurbs are written for RakBaca and links go to official platforms.
 */

export interface DiscoverFilters {
  q?: string;
  type?: WorkType | "all";
  genre?: string;
  status?: string;
}

const ANILIST = "https://graphql.anilist.co";
const memo = new Map<string, { at: number; value: unknown }>();

async function anilist<T>(query: string, variables: Record<string, unknown>): Promise<T | null> {
  const key = query + JSON.stringify(variables);
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < 30 * 60 * 1000) return hit.value as T;
  try {
    const res = await fetch(ANILIST, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "RakBaca/0.1 (discovery metadata)",
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(9000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: T };
    if (!json.data) return null;
    memo.set(key, { at: Date.now(), value: json.data });
    return json.data;
  } catch {
    return null;
  }
}

interface AniMedia {
  id: number;
  title: { romaji?: string; english?: string; native?: string };
  coverImage?: { large?: string };
  description?: string;
  genres?: string[];
  averageScore?: number;
  chapters?: number;
  episodes?: number;
  status?: string;
  format?: string;
  countryOfOrigin?: string;
  startDate?: { year?: number };
  siteUrl?: string;
  externalLinks?: { url: string; site: string }[];
  staff?: { edges?: { role?: string; node?: { name?: { full?: string } } }[] };
}

const MEDIA_FIELDS = `
  id title { romaji english native } coverImage { large } description(asHtml: false)
  genres averageScore chapters episodes status format countryOfOrigin
  startDate { year } siteUrl externalLinks { url site }
  staff(perPage: 4) { edges { role node { name { full } } } }
`;

function aniType(m: AniMedia, requested: WorkType): WorkType {
  if (requested !== "novel") return requested;
  return m.format === "NOVEL" ? "novel" : "manga";
}

function originLabel(code?: string): string {
  return (
    { JP: "Japan", KR: "South Korea", CN: "China", TW: "Taiwan", ID: "Indonesia" }[
      code ?? ""
    ] ?? code ?? "Unknown"
  );
}

function languageLabel(code?: string): string {
  return (
    { JP: "Japanese", KR: "Korean", CN: "Chinese", TW: "Chinese", ID: "Indonesian" }[
      code ?? ""
    ] ?? "—"
  );
}

function toItem(m: AniMedia, type: WorkType): DiscoveryItem {
  const author = m.staff?.edges?.find((e) =>
    /story|original|author/i.test(e.role ?? ""),
  )?.node?.name?.full;
  return {
    source: "anilist",
    id: String(m.id),
    title: m.title.english || m.title.romaji || "Untitled",
    nativeTitle: m.title.native,
    author,
    type: aniType(m, type),
    origin: originLabel(m.countryOfOrigin),
    language: languageLabel(m.countryOfOrigin),
    year: m.startDate?.year,
    status: m.status ? m.status.replace(/_/g, " ").toLowerCase() : undefined,
    genres: m.genres ?? [],
    synopsis: m.description?.replace(/<[^>]+>/g, "").trim(),
    coverUrl: m.coverImage?.large,
    score: m.averageScore ? m.averageScore / 10 : undefined,
    chapters: m.chapters ?? undefined,
    episodes: m.episodes ?? undefined,
    externalLinks: [
      ...(m.externalLinks ?? []).slice(0, 4).map((l) => ({ label: l.site, url: l.url })),
      ...(m.siteUrl ? [{ label: "AniList", url: m.siteUrl }] : []),
    ],
  };
}

const TYPE_QUERY: Record<string, { mediaType: string; country?: string; formatIn?: string[] }> = {
  manga: { mediaType: "MANGA", country: "JP" },
  manhwa: { mediaType: "MANGA", country: "KR" },
  manhua: { mediaType: "MANGA", country: "CN" },
  donghua: { mediaType: "ANIME", country: "CN" },
  novel: { mediaType: "MANGA", formatIn: ["NOVEL"] },
};

async function anilistBrowse(type: WorkType, f: DiscoverFilters): Promise<DiscoveryItem[] | null> {
  const cfg = TYPE_QUERY[type];
  if (!cfg) return null;
  const query = `query ($search: String, $genre: String, $status: MediaStatus) {
    Page(page: 1, perPage: 24) {
      media(type: ${cfg.mediaType}, search: $search, genre: $genre, status: $status,
        ${cfg.country ? `countryOfOrigin: "${cfg.country}",` : ""}
        ${cfg.formatIn ? `format_in: [${cfg.formatIn.join(",")}],` : ""}
        sort: POPULARITY_DESC, isAdult: false) { ${MEDIA_FIELDS} }
    }
  }`;
  const data = await anilist<{ Page: { media: AniMedia[] } }>(query, {
    search: f.q || undefined,
    genre: f.genre || undefined,
    status: f.status || undefined,
  });
  if (!data) return null;
  return data.Page.media.map((m) => toItem(m, type));
}

export async function anilistDetail(id: string): Promise<DiscoveryItem | null> {
  const query = `query ($id: Int) { Media(id: $id) { ${MEDIA_FIELDS} type } }`;
  const data = await anilist<{ Media: AniMedia & { type: string } }>(query, {
    id: Number(id),
  });
  if (!data?.Media) return null;
  const m = data.Media;
  const type: WorkType =
    m.type === "ANIME"
      ? "donghua"
      : m.format === "NOVEL"
        ? "novel"
        : m.countryOfOrigin === "KR"
          ? "manhwa"
          : m.countryOfOrigin === "CN"
            ? "manhua"
            : "manga";
  return toItem(m, type);
}

/* ---------------- Open Library: Indonesian novels/books ---------------- */

interface OLDoc {
  key: string;
  title: string;
  author_name?: string[];
  cover_i?: number;
  first_publish_year?: number;
  language?: string[];
  subject?: string[];
  ratings_average?: number;
}

const ID_AUTHORS = [
  "Andrea Hirata", "Tere Liye", "Dee Lestari", "Eka Kurniawan",
  "Leila S. Chudori", "Pramoedya Ananta Toer", "Ahmad Fuadi", "Ika Natassa",
];

async function openLibrarySearch(q: string, limit = 24): Promise<DiscoveryItem[] | null> {
  const fields = "title,author_name,cover_i,first_publish_year,language,key,subject,ratings_average";
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=${limit}&fields=${fields}`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "RakBaca/0.1 (discovery metadata)" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { docs?: OLDoc[] };
    return (json.docs ?? []).map((d) => ({
      source: "openlibrary" as const,
      id: d.key.replace("/works/", ""),
      title: d.title,
      author: d.author_name?.[0],
      type: "novel" as WorkType,
      origin: "Indonesia",
      language: d.language?.includes("ind") ? "Indonesian" : "Indonesian / translated",
      year: d.first_publish_year,
      genres: (d.subject ?? []).slice(0, 4),
      coverUrl: d.cover_i
        ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`
        : undefined,
      score: d.ratings_average ? Math.round(d.ratings_average * 20) / 10 : undefined,
      externalLinks: [
        { label: "Open Library", url: `https://openlibrary.org${d.key}` },
        {
          label: "Gramedia search",
          url: `https://www.gramedia.com/search?q=${encodeURIComponent(d.title)}`,
        },
      ],
    }));
  } catch {
    return null;
  }
}

async function indonesianBrowse(f: DiscoverFilters): Promise<DiscoveryItem[] | null> {
  if (f.q) return openLibrarySearch(`${f.q} language:ind`);
  const batches = await Promise.all(
    ID_AUTHORS.slice(0, 4).map((a) => openLibrarySearch(`author:"${a}"`, 8)),
  );
  if (batches.every((b) => b === null)) return null;
  const seen = new Set<string>();
  const out: DiscoveryItem[] = [];
  for (const batch of batches) {
    for (const item of batch ?? []) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  }
  return out.slice(0, 24);
}

export async function openLibraryDetail(id: string): Promise<DiscoveryItem | null> {
  const items = await openLibrarySearch(`key:/works/${id}`, 1);
  if (items?.[0]) return items[0];
  try {
    const res = await fetch(`https://openlibrary.org/works/${id}.json`, {
      headers: { "User-Agent": "RakBaca/0.1 (discovery metadata)" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return null;
    const w = (await res.json()) as {
      title?: string;
      description?: string | { value?: string };
      covers?: number[];
      subjects?: string[];
      first_publish_date?: string;
    };
    if (!w.title) return null;
    return {
      source: "openlibrary",
      id,
      title: w.title,
      type: "novel",
      origin: "Indonesia",
      language: "Indonesian",
      year: w.first_publish_date ? Number(w.first_publish_date.slice(-4)) || undefined : undefined,
      genres: (w.subjects ?? []).slice(0, 5),
      synopsis: typeof w.description === "string" ? w.description : w.description?.value,
      coverUrl: w.covers?.[0]
        ? `https://covers.openlibrary.org/b/id/${w.covers[0]}-M.jpg`
        : undefined,
      externalLinks: [{ label: "Open Library", url: `https://openlibrary.org/works/${id}` }],
    };
  } catch {
    return null;
  }
}

/* ---------------- Curated fallback (metadata only) ---------------- */

export const CURATED: DiscoveryItem[] = [
  { source: "curated", id: "one-piece", title: "One Piece", author: "Eiichiro Oda", type: "manga", origin: "Japan", language: "Japanese", year: 1997, status: "releasing", genres: ["Action", "Adventure", "Fantasy"], synopsis: "Monkey D. Luffy sails the Grand Line with his crew hunting the One Piece. The best-selling manga in history, still going.", externalLinks: [{ label: "VIZ (official EN)", url: "https://www.viz.com/shonenjump/chapters/one-piece" }, { label: "Manga Plus", url: "https://mangaplus.shueisha.co.jp/titles/100020" }] },
  { source: "curated", id: "jujutsu-kaisen", title: "Jujutsu Kaisen", author: "Gege Akutami", type: "manga", origin: "Japan", language: "Japanese", year: 2018, status: "finished", genres: ["Action", "Supernatural", "Horror"], synopsis: "Yuji Itadori swallows a cursed finger and joins a school of sorcerers fighting curses born from human fear.", externalLinks: [{ label: "VIZ (official EN)", url: "https://www.viz.com/shonenjump/chapters/jujutsu-kaisen" }, { label: "Manga Plus", url: "https://mangaplus.shueisha.co.jp/" }] },
  { source: "curated", id: "solo-leveling", title: "Solo Leveling", author: "Chugong / DUBU", type: "manhwa", origin: "South Korea", language: "Korean", year: 2018, status: "finished", genres: ["Action", "Fantasy", "Dungeon"], synopsis: "The weakest hunter Sung Jinwoo gains a system that lets him level up without limit. The manhwa that broke the format open.", externalLinks: [{ label: "Tapas (official EN)", url: "https://tapas.io/series/solo-leveling-comic" }, { label: "Tappytoon", url: "https://www.tappytoon.com/en/comics/solo-leveling" }] },
  { source: "curated", id: "omniscient-reader-webtoon", title: "Omniscient Reader", author: "singNsong / Sleepy-C", type: "manhwa", origin: "South Korea", language: "Korean", year: 2020, status: "releasing", genres: ["Action", "Apocalypse", "Fantasy"], synopsis: "Kim Dokja is the only reader who finished a web novel — then its apocalypse becomes real, and he knows every scenario.", externalLinks: [{ label: "WEBTOON (official EN)", url: "https://www.webtoons.com/en/action/omniscient-reader/list?title_no=2154" }] },
  { source: "curated", id: "tower-of-god", title: "Tower of God", author: "SIU", type: "manhwa", origin: "South Korea", language: "Korean", year: 2010, status: "releasing", genres: ["Action", "Fantasy", "Drama"], synopsis: "Bam climbs a tower where each floor is a world and the top grants any wish. A WEBTOON cornerstone.", externalLinks: [{ label: "WEBTOON (official EN)", url: "https://www.webtoons.com/en/fantasy/tower-of-god/list?title_no=95" }] },
  { source: "curated", id: "martial-peak", title: "Martial Peak", author: "Momo / Pikapi", type: "manhua", origin: "China", language: "Chinese", year: 2018, status: "releasing", genres: ["Action", "Martial Arts", "Cultivation"], synopsis: "A lowly sweeper disciple finds a mysterious black book and starts the long climb to the peak of martial arts.", externalLinks: [{ label: "Bilibili Comics", url: "https://www.bilibilicomics.com/" }] },
  { source: "curated", id: "apotheosis", title: "Apotheosis", author: "Ranzai Studio", type: "manhua", origin: "China", language: "Chinese", year: 2015, status: "releasing", genres: ["Action", "Cultivation", "Fantasy"], synopsis: "Enslaved after his family's fall, Luo Zheng turns his own body into a weapon through a forbidden technique.", externalLinks: [{ label: "Bilibili Comics", url: "https://www.bilibilicomics.com/" }] },
  { source: "curated", id: "link-click", title: "Link Click", author: "Bilibili / Haoliners", type: "donghua", origin: "China", language: "Chinese", year: 2021, status: "releasing", genres: ["Drama", "Supernatural", "Thriller"], synopsis: "Two friends dive into photographs to relive the moment they were taken — with rules they keep almost breaking.", episodes: 23, externalLinks: [{ label: "Bilibili (official)", url: "https://www.bilibili.tv/en" }, { label: "Crunchyroll", url: "https://www.crunchyroll.com/series/G79H23Z48/link-click" }] },
  { source: "curated", id: "heaven-officials-blessing", title: "Heaven Official's Blessing", author: "Mo Xiang Tong Xiu", type: "donghua", origin: "China", language: "Chinese", year: 2020, status: "releasing", genres: ["Fantasy", "Romance", "Historical"], synopsis: "A thrice-ascended scrap-collecting god meets a mysterious ghost king. Gorgeous, slow-burn, devastating.", episodes: 23, externalLinks: [{ label: "Bilibili (official)", url: "https://www.bilibili.tv/en" }, { label: "Crunchyroll", url: "https://www.crunchyroll.com/series/GXJHM3GQP/heaven-officials-blessing" }] },
  { source: "curated", id: "mo-dao-zu-shi", title: "Mo Dao Zu Shi", author: "Mo Xiang Tong Xiu", type: "donghua", origin: "China", language: "Chinese", year: 2018, status: "finished", genres: ["Fantasy", "Mystery", "Historical"], synopsis: "The Yiling Patriarch is reborn into a new body and dragged back into the cultivation world's buried crimes.", episodes: 35, externalLinks: [{ label: "WeTV (official)", url: "https://wetv.vip/en" }, { label: "Bilibili (official)", url: "https://www.bilibili.tv/en" }] },
  { source: "curated", id: "lord-of-the-mysteries", title: "Lord of the Mysteries", author: "Cuttlefish That Loves Diving", type: "novel", origin: "China", language: "Chinese", year: 2018, status: "finished", genres: ["Fantasy", "Steampunk", "Mystery"], synopsis: "Klein Moretti wakes in a Victorian world of steam, churches and Beyonder potions, and founds a secret Tarot Club by accident.", chapters: 1430, externalLinks: [{ label: "Webnovel (official EN)", url: "https://www.webnovel.com/book/lord-of-the-mysteries_11022733006234505" }] },
  { source: "curated", id: "omniscient-reader-novel", title: "Omniscient Reader's Viewpoint", author: "singNsong", type: "novel", origin: "South Korea", language: "Korean", year: 2018, status: "finished", genres: ["Apocalypse", "Fantasy", "Meta"], synopsis: "The original web novel behind the webtoon: a reader, a regressor protagonist, and scenarios that punish everyone.", chapters: 551, externalLinks: [{ label: "WEBTOON (webtoon EN)", url: "https://www.webtoons.com/en/action/omniscient-reader/list?title_no=2154" }] },
  { source: "curated", id: "laskar-pelangi", title: "Laskar Pelangi", author: "Andrea Hirata", type: "novel", origin: "Indonesia", language: "Indonesian", year: 2005, status: "finished", genres: ["Drama", "Coming of Age"], synopsis: "Ten poor kids and two stubborn teachers keep a crumbling school alive on Belitung island. Indonesia's modern classic.", externalLinks: [{ label: "Gramedia", url: "https://www.gramedia.com/search?q=Laskar+Pelangi" }, { label: "Open Library", url: "https://openlibrary.org/search?q=laskar+pelangi" }] },
  { source: "curated", id: "bumi-manusia", title: "Bumi Manusia", author: "Pramoedya Ananta Toer", type: "novel", origin: "Indonesia", language: "Indonesian", year: 1980, status: "finished", genres: ["Historical", "Drama"], synopsis: "Minke, a Javanese student in colonial Surabaya, falls for Annelies and collides with the Dutch order. The Buru Quartet opener.", externalLinks: [{ label: "Gramedia", url: "https://www.gramedia.com/search?q=Bumi+Manusia" }, { label: "Open Library", url: "https://openlibrary.org/search?q=bumi+manusia" }] },
  { source: "curated", id: "cantik-itu-luka", title: "Cantik Itu Luka", author: "Eka Kurniawan", type: "novel", origin: "Indonesia", language: "Indonesian", year: 2002, status: "finished", genres: ["Magical Realism", "Historical"], synopsis: "Dewi Ayu rises from her grave after twenty-one years. A century of Indonesian history told as a furious fairy tale.", externalLinks: [{ label: "Gramedia", url: "https://www.gramedia.com/search?q=Cantik+Itu+Luka" }, { label: "Open Library", url: "https://openlibrary.org/search?q=cantik+itu+luka" }] },
  { source: "curated", id: "hujan-tere-liye", title: "Hujan", author: "Tere Liye", type: "novel", origin: "Indonesia", language: "Indonesian", year: 2016, status: "finished", genres: ["Romance", "Sci-Fi", "Drama"], synopsis: "In a future of memory-erasing technology, Lail asks to forget the rain — and the boy tied to every drop of it.", externalLinks: [{ label: "Gramedia", url: "https://www.gramedia.com/search?q=Hujan+Tere+Liye" }, { label: "Open Library", url: "https://openlibrary.org/search?q=hujan+tere+liye" }] },
];

function curatedFiltered(f: DiscoverFilters): DiscoveryItem[] {
  return CURATED.filter((i) => {
    if (f.type && f.type !== "all" && i.type !== f.type) return false;
    if (f.q && !`${i.title} ${i.author ?? ""}`.toLowerCase().includes(f.q.toLowerCase())) return false;
    if (f.genre && !i.genres.some((g) => g.toLowerCase() === f.genre!.toLowerCase())) return false;
    if (f.status && !(i.status ?? "").includes(f.status.toLowerCase().replace(/_/g, " "))) return false;
    return true;
  });
}

export interface DiscoverResult {
  items: DiscoveryItem[];
  /** which live sources answered; empty means curated fallback only */
  liveSources: string[];
}

export async function discover(f: DiscoverFilters): Promise<DiscoverResult> {
  const type = f.type ?? "all";
  const liveSources: string[] = [];
  let items: DiscoveryItem[] = [];

  if (type === "all") {
    const [manga, manhwa, donghua, indo] = await Promise.all([
      anilistBrowse("manga", f),
      anilistBrowse("manhwa", f),
      anilistBrowse("donghua", f),
      indonesianBrowse(f),
    ]);
    if (manga) liveSources.push("AniList");
    if (indo) liveSources.push("Open Library");
    items = [
      ...(manga ?? []).slice(0, 8),
      ...(manhwa ?? []).slice(0, 8),
      ...(donghua ?? []).slice(0, 6),
      ...(indo ?? []).slice(0, 8),
    ];
  } else if (type === "book" || (type === "novel" && f.q)) {
    const [ani, indo] = await Promise.all([anilistBrowse("novel", f), indonesianBrowse(f)]);
    if (ani) liveSources.push("AniList");
    if (indo) liveSources.push("Open Library");
    items = [...(indo ?? []), ...(ani ?? [])];
  } else {
    const ani = await anilistBrowse(type, f);
    if (ani) liveSources.push("AniList");
    items = ani ?? [];
    if (type === "novel") {
      const indo = await indonesianBrowse(f);
      if (indo) {
        liveSources.push("Open Library");
        items = [...indo.slice(0, 12), ...items];
      }
    }
  }

  if (items.length === 0) {
    return { items: curatedFiltered(f), liveSources };
  }
  // Top up thin live results with curated picks the APIs missed.
  if (items.length < 8) {
    const have = new Set(items.map((i) => i.title.toLowerCase()));
    items = [...items, ...curatedFiltered(f).filter((i) => !have.has(i.title.toLowerCase()))];
  }
  return { items, liveSources };
}

export async function discoveryDetail(
  source: string,
  id: string,
): Promise<DiscoveryItem | null> {
  if (source === "anilist") {
    return (await anilistDetail(id)) ?? null;
  }
  if (source === "openlibrary") return openLibraryDetail(id);
  if (source === "curated") return CURATED.find((i) => i.id === id) ?? null;
  return null;
}

export const GENRES = [
  "Action", "Adventure", "Comedy", "Drama", "Fantasy", "Horror",
  "Mystery", "Romance", "Sci-Fi", "Slice of Life", "Supernatural", "Thriller",
];
