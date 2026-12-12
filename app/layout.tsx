import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { THEME_INIT_SCRIPT } from "@/lib/client/settings";
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";

const serif = Fraunces({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});
const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — novels, manga, manhwa, donghua & free classics`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_TAGLINE,
  applicationName: SITE_NAME,
  keywords: [
    "read novels online", "manga tracker", "manhwa", "donghua", "novel Indonesia",
    "public domain books", "epub reader", "cbz reader", "reading tracker",
  ],
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — your reading shelf`,
    description: SITE_TAGLINE,
    url: SITE_URL,
  },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: SITE_TAGLINE },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#171310",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <div className="shell">
          <Nav />
          <main className="main">
            {children}
            <footer className="footer-note">
              <p>
                RakBaca hosts only verified public-domain texts (via Project
                Gutenberg). Copyrighted novels, manga, manhwa and donghua are
                discovery/tracking entries with official links — or files you
                import yourself, which never leave your device.{" "}
                <Link href="/about">About, privacy &amp; content policy</Link>
              </p>
            </footer>
          </main>
        </div>
      </body>
    </html>
  );
}
