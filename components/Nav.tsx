"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { loadSettings, saveSettings } from "@/lib/client/settings";

const LINKS = [
  { href: "/", label: "Home", icon: "⌂" },
  { href: "/library", label: "My Books", icon: "▦" },
  { href: "/discover", label: "Discover", icon: "◎" },
  { href: "/catalog", label: "Catalog", icon: "❧" },
  { href: "/settings", label: "Settings", icon: "⚙" },
];

export function Nav() {
  const pathname = usePathname();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => setTheme(loadSettings().theme), []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    saveSettings({ theme: next });
  };

  return (
    <>
      <aside className="sidebar" aria-label="Primary">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden>R</span>
          <span>RakBaca</span>
        </Link>
        <nav className="sidebar-nav">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={isActive(pathname, l.href) ? "nav-link active" : "nav-link"}
              aria-current={isActive(pathname, l.href) ? "page" : undefined}
            >
              <span aria-hidden>{l.icon}</span> {l.label}
            </Link>
          ))}
        </nav>
        <button type="button" className="theme-toggle" onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
          {theme === "dark" ? "☀ Light" : "☾ Dark"}
        </button>
        <p className="sidebar-note">
          Your imports stay on this device. No account, no sync, no tracking.
        </p>
      </aside>
      <nav className="bottom-nav" aria-label="Primary">
        {LINKS.filter((l) => l.href !== "/catalog").map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={isActive(pathname, l.href) ? "bottom-link active" : "bottom-link"}
            aria-current={isActive(pathname, l.href) ? "page" : undefined}
          >
            <span aria-hidden>{l.icon}</span>
            <span>{l.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function ThemeButton() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => setTheme(loadSettings().theme), []);
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      onClick={() => {
        const next = theme === "dark" ? "light" : "dark";
        setTheme(next);
        saveSettings({ theme: next });
      }}
    >
      {theme === "dark" ? "☀" : "☾"}
    </button>
  );
}
