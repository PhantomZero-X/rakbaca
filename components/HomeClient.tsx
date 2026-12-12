"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { PersonalItem } from "@/lib/types";
import { TYPE_LABELS } from "@/lib/types";
import { activitySummary, listItems, newId, putItem, type ActivitySummary } from "@/lib/client/db";
import { loadSettings, saveSettings } from "@/lib/client/settings";
import { Cover } from "./Cover";
import { ImportDropzone } from "./ImportDropzone";
import { ThemeButton } from "./Nav";

export interface StarterPick {
  slug: string;
  title: string;
  author: string;
  coverUrl: string;
}

function itemHref(item: PersonalItem): string {
  if (item.kind === "catalog" && item.sourceRef) {
    return `/catalog/${item.sourceRef}/read/${item.progressChapter + 1}`;
  }
  if (item.kind === "discovery" && item.sourceRef) {
    const [source, ...rest] = item.sourceRef.split(":");
    return `/discover/${source}/${rest.join(":")}`;
  }
  return `/read/${item.id}`;
}

export function HomeClient({ starters }: { starters: StarterPick[] }) {
  const [items, setItems] = useState<PersonalItem[]>([]);
  const [activity, setActivity] = useState<ActivitySummary>();
  const [goalMin, setGoalMin] = useState(15);
  const [starterDismissed, setStarterDismissed] = useState(true);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    const [list, act] = await Promise.all([listItems(), activitySummary()]);
    setItems(list);
    setActivity(act);
    const s = loadSettings();
    setGoalMin(s.dailyGoalMin);
    setStarterDismissed(s.starterDismissed);
    setLoaded(true);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 5 ? "Still up?" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dateLine = now
    .toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })
    .toUpperCase();

  const continueItem = useMemo(
    () =>
      items
        .filter((i) => i.lastReadAt && i.progressPercent < 100 && i.kind !== "discovery")
        .sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0))[0],
    [items],
  );
  const recent = useMemo(
    () =>
      items
        .filter((i) => i.lastReadAt)
        .sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0))
        .slice(0, 8),
    [items],
  );

  const todayMin = Math.floor((activity?.todaySeconds ?? 0) / 60);
  const goalPct = Math.min(100, Math.round(((activity?.todaySeconds ?? 0) / (goalMin * 60)) * 100));

  const addStarters = async () => {
    for (const s of starters) {
      await putItem({
        id: newId(), kind: "catalog", title: s.title, author: s.author,
        type: "novel", language: "English", group: "Starter shelf",
        status: "unread", favorite: false, coverUrl: s.coverUrl,
        sourceRef: s.slug, totalChapters: 0, totalPages: 0,
        progressChapter: 0, progressPage: 0, progressPercent: 0,
        createdAt: Date.now(),
      });
    }
    saveSettings({ starterDismissed: true });
    void refresh();
  };

  return (
    <section aria-label="Your reading">
      <p className="date-line">{dateLine}</p>
      <div className="home-head">
        <h1 className="greeting">{greeting}</h1>
        <div className="home-head-actions">
          <span className="streak-pill" title="Reading streak (days with 30s+ of reading)">
            <span aria-hidden>🔥</span> {activity?.streak ?? 0}
          </span>
          <ThemeButton />
        </div>
      </div>

      {!loaded ? (
        <p className="muted">Loading your shelf…</p>
      ) : (
        <>
          {continueItem ? (
            <Link href={itemHref(continueItem)} className="continue-card">
              <Cover title={continueItem.title} author={continueItem.author}
                coverUrl={continueItem.coverUrl} coverBlobId={continueItem.coverBlobId}
                className="continue-cover" />
              <div className="continue-body">
                <p className="eyebrow">Continue reading</p>
                <h2>{continueItem.title}</h2>
                <p className="muted italic">{continueItem.author}</p>
                <div className="progress-track" aria-hidden>
                  <div className="progress-fill" style={{ width: `${continueItem.progressPercent}%` }} />
                </div>
                <p className="muted">
                  {Math.round(continueItem.progressPercent)}% · {TYPE_LABELS[continueItem.type]}
                  {continueItem.totalChapters > 0 &&
                    ` · chapter ${continueItem.progressChapter + 1} of ${continueItem.totalChapters}`}
                  {continueItem.totalPages > 0 &&
                    ` · page ${continueItem.progressPage + 1} of ${continueItem.totalPages}`}
                </p>
              </div>
            </Link>
          ) : (
            <div className="continue-card empty-continue">
              <div className="continue-body">
                <p className="eyebrow">Start reading</p>
                <h2>Nothing in progress yet</h2>
                <p className="muted">
                  Import your own EPUB, TXT, PDF or CBZ below, or pick a free
                  public-domain classic from the catalog. Imports stay on this
                  device — there is no account or sync yet.
                </p>
              </div>
            </div>
          )}

          <Link href="/settings" className="goal-card">
            <span
              className="goal-ring"
              style={{ background: `conic-gradient(var(--accent) ${goalPct}%, var(--ring-track) ${goalPct}%)` }}
              aria-hidden
            >
              <span className="goal-ring-inner">{todayMin}</span>
            </span>
            <span className="goal-text">
              <strong>Today&apos;s reading</strong>
              <span className="muted">
                {todayMin} of {goalMin} min{goalPct >= 100 ? " — goal smashed" : ""}
              </span>
            </span>
            <span aria-hidden className="goal-arrow">→</span>
          </Link>

          {recent.length > 0 && (
            <>
              <h2 className="section-title">Recently read</h2>
              <div className="cover-row">
                {recent.map((item) => (
                  <Link key={item.id} href={itemHref(item)} className="row-card">
                    <Cover title={item.title} author={item.author}
                      coverUrl={item.coverUrl} coverBlobId={item.coverBlobId} />
                    <span className="row-card-title">{item.title}</span>
                    <span className="muted small">{Math.round(item.progressPercent)}%</span>
                  </Link>
                ))}
              </div>
            </>
          )}

          {items.length === 0 && !starterDismissed && (
            <div className="starter-card">
              <h2 className="section-title">A starter shelf, on the house</h2>
              <p className="muted">
                Four public-domain classics you can read in full right now.
                Add them to My Books, or dismiss this and import your own files.
              </p>
              <div className="cover-row">
                {starters.map((s) => (
                  <Link key={s.slug} href={`/catalog/${s.slug}`} className="row-card">
                    <Cover title={s.title} author={s.author} coverUrl={s.coverUrl} />
                    <span className="row-card-title">{s.title}</span>
                    <span className="muted small">{s.author}</span>
                  </Link>
                ))}
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn-primary" onClick={addStarters}>
                  Add starter shelf
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    saveSettings({ starterDismissed: true });
                    setStarterDismissed(true);
                  }}
                >
                  No thanks
                </button>
              </div>
            </div>
          )}

          <h2 className="section-title">Import your books</h2>
          <ImportDropzone onImported={refresh} />
        </>
      )}
    </section>
  );
}
