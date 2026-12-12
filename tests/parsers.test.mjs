// Parser fixture tests: TXT, EPUB, CBZ, Gutenberg stripping, streak math.
// Run: npm run test:parsers  (Node >= 22 type stripping imports the TS libs)
import assert from "node:assert/strict";
import JSZip from "jszip";
import { parseComicZip, parseEpub, parseTxt } from "../lib/parse.ts";
import { computeStreak, splitIntoChapters, stripGutenbergBoilerplate } from "../lib/text.ts";

let passed = 0;
function check(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed++;
      console.log(`ok - ${name}`);
    });
}

// --- TXT with chapters + Title by Author ---
await check("txt chapter splitting", () => {
  const body = "word ".repeat(200);
  const text = `The Test Novel by Jane Tester\n\nCHAPTER 1\n\n${body}\n\nCHAPTER 2\n\n${body}\n\nCHAPTER 3\n\n${body}`;
  const parsed = parseTxt(text, "whatever.txt");
  assert.equal(parsed.title, "The Test Novel");
  assert.equal(parsed.author, "Jane Tester");
  assert.equal(parsed.chapters.length, 3);
  assert.match(parsed.chapters[0].title, /Chapter 1/);
});

await check("txt without headings chunks", () => {
  const parsed = parseTxt("hello world. ".repeat(4500), "big.txt");
  assert.ok(parsed.chapters.length >= 2);
});

// --- EPUB fixture ---
await check("epub spine/metadata/cover", async () => {
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip");
  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
  );
  zip.file(
    "OEBPS/content.opf",
    `<?xml version="1.0"?><package><metadata>
      <dc:title>Fixture &amp; Friends</dc:title><dc:creator>Ada Fixture</dc:creator>
      <meta name="cover" content="cover-img"/>
    </metadata><manifest>
      <item id="cover-img" href="cover.jpg" media-type="image/jpeg"/>
      <item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
      <item id="c2" href="ch2.xhtml" media-type="application/xhtml+xml"/>
    </manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>`,
  );
  const para = "<p>" + "Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod. ".repeat(6) + "</p>";
  zip.file("OEBPS/ch1.xhtml", `<html><body><h1>Chapter One</h1>${para}${para}<script>alert(1)</script></body></html>`);
  zip.file("OEBPS/ch2.xhtml", `<html><body><h1>Chapter Two</h1>${para}${para}</body></html>`);
  zip.file("OEBPS/cover.jpg", new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
  const data = await zip.generateAsync({ type: "uint8array" });
  const parsed = await parseEpub(data, "fixture.epub");
  assert.equal(parsed.title, "Fixture & Friends");
  assert.equal(parsed.author, "Ada Fixture");
  assert.equal(parsed.chapters.length, 2);
  assert.equal(parsed.chapters[0].title, "Chapter One");
  assert.ok(parsed.cover && parsed.cover.mime === "image/jpeg");
  assert.ok(!parsed.chapters[0].paragraphs.join(" ").includes("alert"));
});

// --- CBZ fixture with natural sort ---
await check("cbz natural page order", async () => {
  const zip = new JSZip();
  for (const n of ["page10.jpg", "page2.jpg", "page1.jpg", "notes.txt"]) {
    zip.file(n, new Uint8Array([1, 2, 3]));
  }
  const data = await zip.generateAsync({ type: "uint8array" });
  const comic = await parseComicZip(data, "My Comic.cbz");
  assert.equal(comic.title, "My Comic");
  assert.deepEqual(comic.pages.map((p) => p.name), ["page1.jpg", "page2.jpg", "page10.jpg"]);
});

// --- Gutenberg boilerplate + TOC collapse ---
await check("gutenberg strip + chapters", () => {
  const body = "prose ".repeat(300);
  const raw = [
    "The Project Gutenberg eBook of Test",
    "*** START OF THE PROJECT GUTENBERG EBOOK TEST ***",
    "Contents\nCHAPTER 1\nCHAPTER 2\nCHAPTER 3",
    `CHAPTER 1\n\n${body}`,
    `CHAPTER 2\n\n${body}`,
    `CHAPTER 3\n\n${body}`,
    "*** END OF THE PROJECT GUTENBERG EBOOK TEST ***",
    "License text that must not appear",
  ].join("\n\n");
  const stripped = stripGutenbergBoilerplate(raw);
  assert.ok(!stripped.includes("License text"));
  const chapters = splitIntoChapters(stripped);
  assert.equal(chapters.length, 3);
});

// --- streak ---
await check("streak math", () => {
  const active = new Set(["2026-12-10", "2026-12-11", "2026-12-12"]);
  assert.equal(computeStreak(active, "2026-12-12"), 3);
  assert.equal(computeStreak(active, "2026-12-13"), 3); // yesterday still counts
  assert.equal(computeStreak(active, "2026-12-14"), 0);
  assert.equal(computeStreak(new Set(), "2026-12-12"), 0);
});

console.log(`\n${passed} parser tests passed`);
