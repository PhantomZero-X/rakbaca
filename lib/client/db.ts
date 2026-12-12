import type { Chapter, PersonalItem } from "../types";
import { computeStreak, todayKey } from "../text";

/**
 * On-device library storage (IndexedDB). Imported files, covers, progress
 * and reading activity never leave this browser. No account, no sync.
 */

const DB_NAME = "rakbaca";
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore("items", { keyPath: "id" });
        const chapters = db.createObjectStore("chapters", { keyPath: "key" });
        chapters.createIndex("itemId", "itemId", { unique: false });
        const pages = db.createObjectStore("pages", { keyPath: "key" });
        pages.createIndex("itemId", "itemId", { unique: false });
        db.createObjectStore("blobs", { keyPath: "id" });
        db.createObjectStore("activity", { keyPath: "date" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx<T>(
  storeNames: string[],
  mode: IDBTransactionMode,
  run: (stores: Record<string, IDBObjectStore>) => Promise<T> | T,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(storeNames, mode);
        const stores: Record<string, IDBObjectStore> = {};
        for (const name of storeNames) stores[name] = transaction.objectStore(name);
        let result: T;
        Promise.resolve(run(stores)).then(
          (r) => {
            result = r;
          },
          (e) => {
            try { transaction.abort(); } catch { /* already done */ }
            reject(e);
          },
        );
        transaction.oncomplete = () => resolve(result);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error ?? new Error("Transaction aborted"));
      }),
  );
}

function req<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/* ---------------- items ---------------- */

export async function listItems(): Promise<PersonalItem[]> {
  return tx(["items"], "readonly", (s) => req(s.items.getAll() as IDBRequest<PersonalItem[]>));
}

export async function getItem(id: string): Promise<PersonalItem | undefined> {
  return tx(["items"], "readonly", (s) => req(s.items.get(id) as IDBRequest<PersonalItem | undefined>));
}

export async function putItem(item: PersonalItem): Promise<void> {
  await tx(["items"], "readwrite", (s) => req(s.items.put(item)));
}

export async function deleteItem(id: string): Promise<void> {
  const item = await getItem(id);
  await tx(["items", "chapters", "pages", "blobs"], "readwrite", async (s) => {
    await req(s.items.delete(id));
    for (const store of [s.chapters, s.pages]) {
      const keys = await req(store.index("itemId").getAllKeys(id));
      for (const k of keys) await req(store.delete(k));
    }
    if (item?.coverBlobId) await req(s.blobs.delete(item.coverBlobId));
    if (item?.pdfBlobId) await req(s.blobs.delete(item.pdfBlobId));
  });
}

/* ---------------- content ---------------- */

export async function putChapters(itemId: string, chapters: Chapter[]): Promise<void> {
  await tx(["chapters"], "readwrite", async (s) => {
    for (let i = 0; i < chapters.length; i++) {
      await req(s.chapters.put({ key: `${itemId}:${i}`, itemId, index: i, ...chapters[i] }));
    }
  });
}

export async function getChapter(itemId: string, index: number): Promise<Chapter | undefined> {
  const row = await tx(["chapters"], "readonly", (s) =>
    req(s.chapters.get(`${itemId}:${index}`) as IDBRequest<(Chapter & { key: string }) | undefined>),
  );
  return row ? { title: row.title, paragraphs: row.paragraphs } : undefined;
}

export async function getChapterTitles(itemId: string, total: number): Promise<string[]> {
  const rows = await tx(["chapters"], "readonly", (s) =>
    req(s.chapters.index("itemId").getAll(itemId) as IDBRequest<(Chapter & { index: number })[]>),
  );
  const titles = new Array<string>(total).fill("");
  for (const r of rows) titles[r.index] = r.title;
  return titles.map((t, i) => t || `Chapter ${i + 1}`);
}

export async function putPages(itemId: string, pages: Blob[]): Promise<void> {
  await tx(["pages"], "readwrite", async (s) => {
    for (let i = 0; i < pages.length; i++) {
      await req(s.pages.put({ key: `${itemId}:${i}`, itemId, index: i, blob: pages[i] }));
    }
  });
}

export async function getPage(itemId: string, index: number): Promise<Blob | undefined> {
  const row = await tx(["pages"], "readonly", (s) =>
    req(s.pages.get(`${itemId}:${index}`) as IDBRequest<{ blob: Blob } | undefined>),
  );
  return row?.blob;
}

export async function putBlob(blob: Blob): Promise<string> {
  const id = newId();
  await tx(["blobs"], "readwrite", (s) => req(s.blobs.put({ id, blob })));
  return id;
}

export async function getBlob(id: string): Promise<Blob | undefined> {
  const row = await tx(["blobs"], "readonly", (s) =>
    req(s.blobs.get(id) as IDBRequest<{ blob: Blob } | undefined>),
  );
  return row?.blob;
}

/* ---------------- activity / streak / goal ---------------- */

export async function recordReadingSeconds(seconds: number): Promise<void> {
  if (seconds <= 0) return;
  const date = todayKey();
  await tx(["activity"], "readwrite", async (s) => {
    const row = await req(s.activity.get(date) as IDBRequest<{ date: string; seconds: number } | undefined>);
    await req(s.activity.put({ date, seconds: (row?.seconds ?? 0) + seconds }));
  });
}

export interface ActivitySummary {
  todaySeconds: number;
  streak: number;
  totalSeconds: number;
  activeDays: number;
}

export async function activitySummary(): Promise<ActivitySummary> {
  const rows = await tx(["activity"], "readonly", (s) =>
    req(s.activity.getAll() as IDBRequest<{ date: string; seconds: number }[]>),
  );
  const today = todayKey();
  const active = new Set(rows.filter((r) => r.seconds >= 30).map((r) => r.date));
  return {
    todaySeconds: rows.find((r) => r.date === today)?.seconds ?? 0,
    streak: computeStreak(active, today),
    totalSeconds: rows.reduce((n, r) => n + r.seconds, 0),
    activeDays: active.size,
  };
}

/* ---------------- storage + backup ---------------- */

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    const est = await navigator.storage.estimate();
    return { usage: est.usage ?? 0, quota: est.quota ?? 0 };
  } catch {
    return null;
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(b64: string, mime: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export interface BackupFile {
  app: "rakbaca";
  version: 1;
  exportedAt: string;
  items: PersonalItem[];
  chapters: Record<string, Chapter[]>;
  pages: Record<string, { mime: string; data: string }[]>;
  blobs: Record<string, { mime: string; data: string }>;
  activity: { date: string; seconds: number }[];
}

export async function exportBackup(): Promise<BackupFile> {
  const items = await listItems();
  const chapters: BackupFile["chapters"] = {};
  const pages: BackupFile["pages"] = {};
  const blobs: BackupFile["blobs"] = {};
  for (const item of items) {
    if (item.totalChapters > 0 && item.kind === "import") {
      const list: Chapter[] = [];
      for (let i = 0; i < item.totalChapters; i++) {
        list.push((await getChapter(item.id, i)) ?? { title: `Chapter ${i + 1}`, paragraphs: [] });
      }
      chapters[item.id] = list;
    }
    if (item.totalPages > 0) {
      const list: { mime: string; data: string }[] = [];
      for (let i = 0; i < item.totalPages; i++) {
        const blob = await getPage(item.id, i);
        if (blob) list.push({ mime: blob.type || "image/jpeg", data: await blobToBase64(blob) });
      }
      pages[item.id] = list;
    }
    for (const blobId of [item.coverBlobId, item.pdfBlobId]) {
      if (blobId) {
        const blob = await getBlob(blobId);
        if (blob) blobs[blobId] = { mime: blob.type || "application/octet-stream", data: await blobToBase64(blob) };
      }
    }
  }
  const activity = await tx(["activity"], "readonly", (s) =>
    req(s.activity.getAll() as IDBRequest<{ date: string; seconds: number }[]>),
  );
  return {
    app: "rakbaca",
    version: 1,
    exportedAt: new Date().toISOString(),
    items,
    chapters,
    pages,
    blobs,
    activity,
  };
}

export async function importBackup(backup: BackupFile): Promise<number> {
  if (backup.app !== "rakbaca" || !Array.isArray(backup.items)) {
    throw new Error("Not a RakBaca backup file");
  }
  for (const [id, b] of Object.entries(backup.blobs ?? {})) {
    await tx(["blobs"], "readwrite", (s) =>
      req(s.blobs.put({ id, blob: base64ToBlob(b.data, b.mime) })),
    );
  }
  for (const item of backup.items) {
    await putItem(item);
    const chapters = backup.chapters?.[item.id];
    if (chapters?.length) await putChapters(item.id, chapters);
    const pages = backup.pages?.[item.id];
    if (pages?.length) {
      await putPages(item.id, pages.map((p) => base64ToBlob(p.data, p.mime)));
    }
  }
  for (const row of backup.activity ?? []) {
    await tx(["activity"], "readwrite", (s) => req(s.activity.put(row)));
  }
  return backup.items.length;
}
