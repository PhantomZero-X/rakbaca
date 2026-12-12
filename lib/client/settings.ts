export interface Settings {
  theme: "dark" | "light";
  dailyGoalMin: number;
  starterDismissed: boolean;
}

const KEY = "rakbaca:settings";
const DEFAULTS: Settings = { theme: "dark", dailyGoalMin: 15, starterDismissed: false };

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch { /* private mode etc. */ }
  return { ...DEFAULTS };
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...loadSettings(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch { /* ignore */ }
  if (patch.theme) applyTheme(patch.theme);
  return next;
}

export function applyTheme(theme: "dark" | "light"): void {
  document.documentElement.dataset.theme = theme;
}

/** Inline script for <head>: set theme before first paint, no flash. */
export const THEME_INIT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem("rakbaca:settings")||"{}");document.documentElement.dataset.theme=s.theme==="light"?"light":"dark";}catch(e){document.documentElement.dataset.theme="dark";}})();`;

export interface ReaderPrefs {
  fontSize: number;
  lineHeight: number;
  font: "serif" | "sans";
  theme: "dark" | "sepia" | "light";
  comicMode: "vertical" | "paged";
  comicDir: "ltr" | "rtl";
  comicFit: "width" | "height" | "original";
}

const READER_KEY = "rakbaca:reader";
const READER_DEFAULTS: ReaderPrefs = {
  fontSize: 19, lineHeight: 1.75, font: "serif", theme: "dark",
  comicMode: "vertical", comicDir: "ltr", comicFit: "width",
};

export function loadReaderPrefs(): ReaderPrefs {
  try {
    const raw = localStorage.getItem(READER_KEY);
    if (raw) return { ...READER_DEFAULTS, ...(JSON.parse(raw) as Partial<ReaderPrefs>) };
  } catch { /* ignore */ }
  return { ...READER_DEFAULTS };
}

export function saveReaderPrefs(patch: Partial<ReaderPrefs>): ReaderPrefs {
  const next = { ...loadReaderPrefs(), ...patch };
  try {
    localStorage.setItem(READER_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
  return next;
}
