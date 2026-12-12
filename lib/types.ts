export type WorkType =
  | "novel"
  | "manga"
  | "manhwa"
  | "manhua"
  | "donghua"
  | "book";

export type ItemStatus = "reading" | "unread" | "finished";

export interface CatalogWork {
  slug: string;
  gutenbergId: number;
  title: string;
  author: string;
  year: number;
  language: string;
  origin: string;
  genres: string[];
  blurb: string;
}

export interface Chapter {
  title: string;
  paragraphs: string[];
}

export interface ExternalLink {
  label: string;
  url: string;
}

export interface DiscoveryItem {
  source: "anilist" | "openlibrary" | "curated";
  id: string;
  title: string;
  nativeTitle?: string;
  author?: string;
  type: WorkType;
  origin: string;
  language: string;
  year?: number;
  status?: string;
  genres: string[];
  synopsis?: string;
  coverUrl?: string;
  score?: number;
  chapters?: number;
  episodes?: number;
  externalLinks: ExternalLink[];
}

/** A book/comic/show on the user's own shelf. Stored only in IndexedDB. */
export interface PersonalItem {
  id: string;
  kind: "import" | "catalog" | "discovery";
  title: string;
  author: string;
  type: WorkType;
  language: string;
  group: string;
  status: ItemStatus;
  favorite: boolean;
  coverUrl?: string;
  /** blob id in the blobs store (imported cover / first comic page) */
  coverBlobId?: string;
  /** blob id of an imported PDF that could not be text-extracted */
  pdfBlobId?: string;
  format?: "epub" | "txt" | "pdf" | "cbz" | "zip";
  /** catalog slug or discovery source:id */
  sourceRef?: string;
  totalChapters: number;
  totalPages: number;
  progressChapter: number;
  progressPage: number;
  progressPercent: number;
  episodeProgress?: number;
  totalEpisodes?: number;
  externalLinks?: ExternalLink[];
  createdAt: number;
  lastReadAt?: number;
}

export const TYPE_LABELS: Record<WorkType, string> = {
  novel: "Novel",
  manga: "Manga",
  manhwa: "Manhwa",
  manhua: "Manhua",
  donghua: "Donghua",
  book: "Book",
};
