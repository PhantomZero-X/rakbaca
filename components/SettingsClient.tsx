"use client";

import { useEffect, useRef, useState } from "react";
import {
  activitySummary, exportBackup, importBackup, listItems, storageEstimate,
  type ActivitySummary, type BackupFile,
} from "@/lib/client/db";
import { loadSettings, saveSettings } from "@/lib/client/settings";

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function SettingsClient() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [goal, setGoal] = useState(15);
  const [activity, setActivity] = useState<ActivitySummary>();
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [bookCount, setBookCount] = useState(0);
  const [message, setMessage] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    const s = loadSettings();
    setTheme(s.theme);
    setGoal(s.dailyGoalMin);
    setActivity(await activitySummary());
    setStorage(await storageEstimate());
    setBookCount((await listItems()).length);
  };
  useEffect(() => {
    void refresh();
  }, []);

  const downloadBackup = async () => {
    setMessage("Building backup… large libraries can take a while.");
    const backup = await exportBackup();
    const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rakbaca-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage(`Backup exported (${formatBytes(blob.size)}). Keep it somewhere safe.`);
  };

  const restoreBackup = async (file: File) => {
    try {
      const backup = JSON.parse(await file.text()) as BackupFile;
      const count = await importBackup(backup);
      setMessage(`Restored ${count} books from backup.`);
      void refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Restore failed");
    }
  };

  return (
    <section aria-label="Settings">
      <h1 className="page-title">Settings</h1>

      <div className="settings-card">
        <h2>Appearance</h2>
        <div className="pill-row" aria-label="Theme">
          {(["dark", "light"] as const).map((t) => (
            <button key={t} type="button" className={theme === t ? "pill active" : "pill"}
              onClick={() => {
                setTheme(t);
                saveSettings({ theme: t });
              }}>
              {t === "dark" ? "☾ Warm dark" : "☀ Light"}
            </button>
          ))}
        </div>
        <label className="goal-setting">
          Daily reading goal: <strong>{goal} min</strong>
          <input
            type="range" min={5} max={120} step={5} value={goal}
            onChange={(e) => {
              const v = Number(e.target.value);
              setGoal(v);
              saveSettings({ dailyGoalMin: v });
            }}
          />
        </label>
      </div>

      <div className="settings-card">
        <h2>Your reading</h2>
        <ul className="stat-list">
          <li>Streak: <strong>{activity?.streak ?? 0} days</strong></li>
          <li>Today: <strong>{Math.floor((activity?.todaySeconds ?? 0) / 60)} min</strong></li>
          <li>All time: <strong>{Math.floor((activity?.totalSeconds ?? 0) / 60)} min</strong> across {activity?.activeDays ?? 0} active days</li>
          <li>Books on shelf: <strong>{bookCount}</strong></li>
        </ul>
      </div>

      <div className="settings-card">
        <h2>Storage &amp; backup</h2>
        <p className="muted">
          Imports, progress and activity live in this browser&apos;s IndexedDB.
          There is no account and no sync yet, and clearing browser data
          deletes your library. Export a backup to move devices or stay safe.
        </p>
        {storage && (
          <p className="muted">
            Using {formatBytes(storage.usage)} of {formatBytes(storage.quota)} available.
          </p>
        )}
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={downloadBackup}>
            Export backup
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
            Restore backup
          </button>
          <input
            ref={fileRef} type="file" accept=".json,application/json" hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void restoreBackup(f);
              e.target.value = "";
            }}
          />
        </div>
        {message && <p aria-live="polite">{message}</p>}
      </div>
    </section>
  );
}
