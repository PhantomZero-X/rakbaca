# RakBaca

A reading shelf for novels, manga, manhwa, manhua and donghua — foreign and
Indonesian — with a warm dark bookshelf UI, responsive design, SEO and true
SSR (Next.js App Router + TypeScript, plain CSS, no database, no secrets).

## The content model (read this first)

RakBaca does **not** scrape or host pirated complete copyrighted novels,
comics or donghua. It is built from three legal layers:

1. **Personal imports** — EPUB, TXT, PDF and CBZ/ZIP files the user owns,
   parsed and stored **only in the browser's IndexedDB**. Nothing is
   uploaded. Multi-file + drag-and-drop import, shelves/groups with stacked
   covers, status filters, search/sort, edit/delete, progress, daily goal
   and streak from real reading activity, backup export/import (JSON).
2. **Legal public catalog** — 22 verified Project Gutenberg public-domain
   works (IDs checked against live Gutenberg headers). Full text is fetched
   server-side, license boilerplate stripped, chapters parsed, and rendered
   SSR chapter by chapter. No Indonesian/Malay public-domain text could be
   verified on Gutenberg, so none is faked.
3. **Discovery** — manga (JP), manhwa (KR), manhua/donghua (CN), web/light
   novels via the AniList GraphQL API; Indonesian novels via Open Library;
   plus a curated metadata fallback (own blurbs, generated covers, official
   platform links) so the page never goes empty when an API is down.
   Copyrighted titles are metadata + official links + shelf/episode
   tracking only. Donghua is a watchlist with episode progress, never
   hosted video.

## Features

- Home: greeting, streak pill, theme toggle, Continue Reading hero, daily
  goal ring, Recently read, starter shelf, import dropzone
- My Books: stacked-cover shelves by group, All/Reading/Unread/Finished/
  Favorites, search, sort, shelf/grid toggle, full metadata editing
- Novel reader: chapters/TOC, keyboard nav, font size, line height,
  serif/sans, dark/sepia/light themes, progress
- Comic reader: vertical scroll + paged mode, LTR/RTL, fit width/height/
  original, zoom, page progress, lazy page loading
- PDF: text extraction via pdfjs-dist into chapters; scanned PDFs fall back
  to an embedded viewer (clearly labelled)
- EPUB: spine/metadata/cover parsing, text-only extraction (imported markup
  is never injected, so hostile EPUBs cannot run script)
- SEO: per-page metadata, canonicals, OpenGraph/Twitter, JSON-LD for public
  works, `sitemap.xml`, `robots.txt` (library/reader/settings disallowed +
  noindex), PWA manifest + icons, generated OG image
- Mobile floating pill nav, desktop sidebar, light + warm-dark themes

## Local development

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck
npm run test:parsers # TXT/EPUB/CBZ/Gutenberg/streak fixture tests
npm run build && npm start
```

## Deploy (Vercel)

Import the repo in Vercel; framework preset Next.js, no build overrides, no
database. Set one env var so canonical/sitemap/OG URLs are correct:

```
NEXT_PUBLIC_SITE_URL=https://your-domain.example
```

No other env vars or secrets are required. AniList/Open Library/Gutenberg
are called server-side with timeouts and graceful fallbacks.

## Privacy & storage

Imports, covers, progress, activity and settings live in IndexedDB /
localStorage on the device. There is **no account and no sync yet** —
clearing browser data deletes the library, so use Settings → Export backup
to move devices. The server never receives library data.

## Known limitations

- No accounts/sync (by design for v1); backup file is the migration path
- AniList/Open Library availability depends on those APIs; curated fallback
  covers outages, and live results top up with curated picks when thin
- PDF text extraction quality depends on the PDF's text layer; scanned PDFs
  use the embedded viewer and have no chapter progress
- EPUB rendering is text-paragraph based (no publisher CSS/images inline)
- Chapter detection is heuristic for heading-less books (word-count chunks)
- Very large CBZ libraries are bounded by browser IndexedDB quota
