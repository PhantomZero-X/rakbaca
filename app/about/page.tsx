import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "About, privacy & content policy",
  description:
    "How RakBaca works: on-device personal imports, a verified public-domain catalog, and discovery with official links for copyrighted titles.",
  alternates: { canonical: `${SITE_URL}/about` },
};

export default function AboutPage() {
  return (
    <article className="prose">
      <h1 className="page-title">About RakBaca</h1>
      <p>
        RakBaca is a reading shelf for novels, manga, manhwa, manhua and
        donghua — foreign and Indonesian — built around one rule: your library
        is yours, and other people&apos;s copyright is theirs.
      </p>

      <h2>What you can read here</h2>
      <p>
        <strong>Public-domain classics, in full.</strong> The{" "}
        <Link href="/catalog">catalog</Link> holds verified Project Gutenberg
        works whose copyright has expired. Full text is fetched server-side
        from Gutenberg, stripped of its license boilerplate, and rendered
        chapter by chapter.
      </p>
      <p>
        <strong>Your own files.</strong> Import EPUB, TXT, PDF and CBZ/ZIP
        comics into <Link href="/library">My Books</Link>. They are parsed and
        stored in your browser&apos;s IndexedDB and never uploaded anywhere.
        Only import files you have the right to use.
      </p>
      <p>
        <strong>Everything else is discovery.</strong> Modern novels, manga,
        manhwa, manhua, donghua and Indonesian titles appear in{" "}
        <Link href="/discover">Discover</Link> as metadata (AniList, Open
        Library, or RakBaca-curated) with links to official platforms and
        shelf/episode tracking. RakBaca does not scrape, host, or proxy
        pirated chapters or episodes.
      </p>

      <h2>Privacy</h2>
      <p>
        There is no account and no sync yet. Your imports, progress, streaks
        and settings live only in this browser. Clearing browser data deletes
        them, so export a backup from <Link href="/settings">Settings</Link>{" "}
        before switching devices. The server only serves public pages and
        fetches public metadata/full public-domain text; it never sees your
        library.
      </p>

      <h2>Content &amp; takedown</h2>
      <p>
        If you believe a catalog text is not actually public domain in your
        jurisdiction, or a metadata entry misuses your work, contact the site
        operator and it will be reviewed and removed if warranted. Cover
        images in Discovery come from AniList/Open Library metadata; curated
        entries use generated covers.
      </p>
    </article>
  );
}
