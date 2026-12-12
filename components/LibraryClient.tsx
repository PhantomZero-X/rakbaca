"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ItemStatus, PersonalItem, WorkType } from "@/lib/types";
import { TYPE_LABELS } from "@/lib/types";
import { deleteItem, listItems, putItem } from "@/lib/client/db";
import { Cover } from "./Cover";
import { ImportDropzone } from "./ImportDropzone";

type Filter = "all" | ItemStatus | "favorites";
type Sort = "recent" | "title" | "author" | "added" | "progress";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "reading", label: "Reading" },
  { key: "unread", label: "Unread" },
  { key: "finished", label: "Finished" },
  { key: "favorites", label: "Favorites" },
];

function itemHref(item: PersonalItem): string {
  if (item.kind === "catalog" && item.sourceRef) return `/catalog/${item.sourceRef}`;
  if (item.kind === "discovery" && item.sourceRef) {
    const [source, ...rest] = item.sourceRef.split(":");
    return `/discover/${source}/${rest.join(":")}`;
  }
  return `/read/${item.id}`;
}

export function LibraryClient() {
  const [items, setItems] = useState<PersonalItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const [view, setView] = useState<"shelf" | "grid">("shelf");
  const [showImport, setShowImport] = useState(false);
  const [editing, setEditing] = useState<PersonalItem | null>(null);

  const refresh = useCallback(async () => {
    setItems(await listItems());
    setLoaded(true);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const groups = useMemo(() => new Set(items.map((i) => i.group || "Ungrouped")), [items]);

  const visible = useMemo(() => {
    let list = items.filter((i) => {
      if (filter === "favorites" && !i.favorite) return false;
      if (filter !== "all" && filter !== "favorites" && i.status !== filter) return false;
      if (query) {
        const q = query.toLowerCase();
        return `${i.title} ${i.author} ${i.group}`.toLowerCase().includes(q);
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      switch (sort) {
        case "title": return a.title.localeCompare(b.title);
        case "author": return a.author.localeCompare(b.author);
        case "added": return b.createdAt - a.createdAt;
        case "progress": return b.progressPercent - a.progressPercent;
        default: return (b.lastReadAt ?? b.createdAt) - (a.lastReadAt ?? a.createdAt);
      }
    });
    return list;
  }, [items, filter, query, sort]);

  const byGroup = useMemo(() => {
    const map = new Map<string, PersonalItem[]>();
    for (const item of visible) {
      const g = item.group || "Ungrouped";
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(item);
    }
    return [...map.entries()];
  }, [visible]);

  const save = async (item: PersonalItem) => {
    await putItem(item);
    setEditing(null);
    void refresh();
  };

  return (
    <section aria-label="My Books">
      <div className="page-head">
        <div>
          <h1 className="page-title">My Books</h1>
          <p className="muted">
            {items.length} {items.length === 1 ? "book" : "books"} · {groups.size}{" "}
            {groups.size === 1 ? "group" : "groups"} · on this device only
          </p>
        </div>
        <div className="page-head-actions">
          <button type="button" className="icon-btn" aria-label={view === "shelf" ? "Grid view" : "Shelf view"}
            onClick={() => setView(view === "shelf" ? "grid" : "shelf")}>
            {view === "shelf" ? "▦" : "☰"}
          </button>
          <button type="button" className="icon-btn" aria-label="Import books"
            onClick={() => setShowImport(!showImport)}>
            +
          </button>
        </div>
      </div>

      {showImport && <ImportDropzone onImported={refresh} />}

      <div className="library-controls">
        <label className="search-box">
          <span aria-hidden>⌕</span>
          <input
            type="search"
            placeholder="Search title, author, group…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search your books"
          />
        </label>
        <label className="sort-box">
          <span className="sr-only">Sort books</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="recent">Recently read</option>
            <option value="added">Recently added</option>
            <option value="title">Title A–Z</option>
            <option value="author">Author A–Z</option>
            <option value="progress">Progress</option>
          </select>
        </label>
      </div>

      <div className="pill-row" role="tablist" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            className={filter === f.key ? "pill active" : "pill"}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {!loaded ? (
        <p className="muted">Loading your shelf…</p>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <h2>Your shelf is empty</h2>
          <p className="muted">
            Import EPUB, TXT, PDF or CBZ/ZIP files you own, add a free classic
            from the <Link href="/catalog">catalog</Link>, or track a manga,
            manhwa or donghua from <Link href="/discover">Discover</Link>.
            Everything here lives in this browser — no account, no sync yet,
            so export a backup from Settings before wiping your browser data.
          </p>
          <ImportDropzone onImported={refresh} />
        </div>
      ) : visible.length === 0 ? (
        <p className="muted">Nothing matches that filter. Loosen up a little.</p>
      ) : view === "grid" ? (
        <div className="book-grid">
          {visible.map((item) => (
            <BookTile key={item.id} item={item} onEdit={() => setEditing(item)} />
          ))}
        </div>
      ) : (
        byGroup.map(([group, groupItems]) => (
          <div key={group} className="shelf-block">
            <h2 className="shelf-label">
              {group} <span className="muted small">· {groupItems.length}</span>
            </h2>
            <div className="shelf">
              {groupItems.map((item, idx) => (
                <div key={item.id} className="shelf-slot">
                  <Link href={itemHref(item)} className="stacked-cover" aria-label={`Open ${item.title}`}>
                    {groupItems.length > 1 && (
                      <>
                        <span className="stack-layer stack-2" aria-hidden />
                        <span className="stack-layer stack-1" aria-hidden />
                      </>
                    )}
                    <Cover title={item.title} author={item.author}
                      coverUrl={item.coverUrl} coverBlobId={item.coverBlobId} />
                    <span className="cover-badge">{shortBadge(item, idx)}</span>
                  </Link>
                  <button type="button" className="tile-edit" onClick={() => setEditing(item)}
                    aria-label={`Edit ${item.title}`}>
                    ✎
                  </button>
                  <span className="shelf-title">{item.title}</span>
                </div>
              ))}
            </div>
            <div className="shelf-plank" aria-hidden />
          </div>
        ))
      )}

      {editing && (
        <EditDialog
          item={editing}
          onClose={() => setEditing(null)}
          onSave={save}
          onDelete={async () => {
            await deleteItem(editing.id);
            setEditing(null);
            void refresh();
          }}
        />
      )}
    </section>
  );
}

function shortBadge(item: PersonalItem, _idx: number): string {
  if (item.progressPercent > 0 && item.progressPercent < 100) {
    return `${Math.round(item.progressPercent)}%`;
  }
  if (item.status === "finished") return "Done";
  return TYPE_LABELS[item.type];
}

function BookTile({ item, onEdit }: { item: PersonalItem; onEdit: () => void }) {
  return (
    <div className="book-tile">
      <Link href={itemHref(item)}>
        <Cover title={item.title} author={item.author}
          coverUrl={item.coverUrl} coverBlobId={item.coverBlobId} />
      </Link>
      <span className="row-card-title">{item.title}</span>
      <span className="muted small">
        {item.author} · {TYPE_LABELS[item.type]}
        {item.progressPercent > 0 && ` · ${Math.round(item.progressPercent)}%`}
      </span>
      <button type="button" className="btn btn-ghost btn-small" onClick={onEdit}>
        Edit
      </button>
    </div>
  );
}

function EditDialog({
  item,
  onClose,
  onSave,
  onDelete,
}: {
  item: PersonalItem;
  onClose: () => void;
  onSave: (item: PersonalItem) => void;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState({ ...item });
  const set = <K extends keyof PersonalItem>(key: K, value: PersonalItem[K]) =>
    setDraft({ ...draft, [key]: value });

  return (
    <div className="dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={`Edit ${item.title}`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>Edit book</h2>
        <label>Title<input value={draft.title} onChange={(e) => set("title", e.target.value)} /></label>
        <label>Author<input value={draft.author} onChange={(e) => set("author", e.target.value)} /></label>
        <div className="form-grid">
          <label>
            Type
            <select value={draft.type} onChange={(e) => set("type", e.target.value as WorkType)}>
              {(Object.keys(TYPE_LABELS) as WorkType[]).map((t) => (
                <option key={t} value={t}>{TYPE_LABELS[t]}</option>
              ))}
            </select>
          </label>
          <label>Language<input value={draft.language} onChange={(e) => set("language", e.target.value)} /></label>
          <label>Group / shelf<input value={draft.group} onChange={(e) => set("group", e.target.value)} /></label>
          <label>
            Status
            <select value={draft.status} onChange={(e) => set("status", e.target.value as ItemStatus)}>
              <option value="unread">Unread</option>
              <option value="reading">Reading</option>
              <option value="finished">Finished</option>
            </select>
          </label>
        </div>
        {draft.type === "donghua" && (
          <div className="form-grid">
            <label>
              Episode progress
              <input type="number" min={0} value={draft.episodeProgress ?? 0}
                onChange={(e) => set("episodeProgress", Number(e.target.value))} />
            </label>
            <label>
              Total episodes
              <input type="number" min={0} value={draft.totalEpisodes ?? 0}
                onChange={(e) => set("totalEpisodes", Number(e.target.value) || undefined)} />
            </label>
          </div>
        )}
        <label className="check-row">
          <input type="checkbox" checked={draft.favorite}
            onChange={(e) => set("favorite", e.target.checked)} />
          Favorite
        </label>
        {item.externalLinks && item.externalLinks.length > 0 && (
          <p className="muted small">
            Official links:{" "}
            {item.externalLinks.map((l) => (
              <span key={l.url}>
                <a href={l.url} target="_blank" rel="noreferrer">{l.label}</a>{" "}
              </span>
            ))}
          </p>
        )}
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={() => onSave(draft)}>Save</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              if (confirm(`Delete “${item.title}” from this device? This cannot be undone.`)) {
                onDelete();
              }
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
