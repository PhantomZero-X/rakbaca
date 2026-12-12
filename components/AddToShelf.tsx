"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { PersonalItem, WorkType } from "@/lib/types";
import { listItems, newId, putItem } from "@/lib/client/db";

export interface ShelfSeed {
  title: string;
  author: string;
  type: WorkType;
  language: string;
  group: string;
  kind: "catalog" | "discovery";
  sourceRef: string;
  coverUrl?: string;
  totalChapters?: number;
  totalEpisodes?: number;
  externalLinks?: { label: string; url: string }[];
}

export function AddToShelf({ seed }: { seed: ShelfSeed }) {
  const [existing, setExisting] = useState<PersonalItem | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    listItems().then((items) => {
      setExisting(items.find((i) => i.sourceRef === seed.sourceRef) ?? null);
      setLoaded(true);
    });
  }, [seed.sourceRef]);

  if (!loaded) return <button className="btn btn-ghost" disabled>Checking shelf…</button>;
  if (existing) {
    return (
      <Link className="btn btn-ghost" href="/library">
        ✓ On your shelf — open My Books
      </Link>
    );
  }
  return (
    <button
      type="button"
      className="btn btn-primary"
      onClick={async () => {
        const item: PersonalItem = {
          id: newId(),
          kind: seed.kind,
          title: seed.title,
          author: seed.author,
          type: seed.type,
          language: seed.language,
          group: seed.group,
          status: "unread",
          favorite: false,
          coverUrl: seed.coverUrl,
          sourceRef: seed.sourceRef,
          totalChapters: seed.totalChapters ?? 0,
          totalPages: 0,
          totalEpisodes: seed.totalEpisodes,
          episodeProgress: seed.totalEpisodes ? 0 : undefined,
          progressChapter: 0,
          progressPage: 0,
          progressPercent: 0,
          externalLinks: seed.externalLinks,
          createdAt: Date.now(),
        };
        await putItem(item);
        setExisting(item);
      }}
    >
      + Add to my shelf
    </button>
  );
}
