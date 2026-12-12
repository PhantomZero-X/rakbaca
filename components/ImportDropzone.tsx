"use client";

import { useRef, useState } from "react";
import { importFiles, type ImportResult } from "@/lib/client/importers";

export function ImportDropzone({ onImported }: { onImported?: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState<string>();
  const [results, setResults] = useState<ImportResult[]>([]);

  const handle = async (files: FileList | File[]) => {
    const list = [...files];
    if (!list.length) return;
    setResults([]);
    const res = await importFiles(list, (done, total, name) => {
      setBusy(name ? `Importing ${done + 1}/${total}: ${name}` : undefined);
    });
    setBusy(undefined);
    setResults(res);
    if (res.some((r) => r.item)) onImported?.();
  };

  return (
    <div>
      <div
        className={dragging ? "dropzone dragging" : "dropzone"}
        role="button"
        tabIndex={0}
        aria-label="Import EPUB, TXT, PDF, CBZ or ZIP files"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handle(e.dataTransfer.files);
        }}
      >
        <p className="dropzone-title">{busy ?? "Drop books here, or tap to import"}</p>
        <p className="dropzone-sub">
          EPUB · TXT · PDF · CBZ/ZIP comics — stored only on this device
        </p>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".epub,.txt,.md,.pdf,.cbz,.zip"
        hidden
        onChange={(e) => {
          if (e.target.files) void handle(e.target.files);
          e.target.value = "";
        }}
      />
      {results.length > 0 && (
        <ul className="import-results" aria-live="polite">
          {results.map((r, i) => (
            <li key={i} className={r.error ? "err" : "ok"}>
              {r.error ? `${r.file}: ${r.error}` : `Added “${r.item!.title}”`}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
