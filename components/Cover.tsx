"use client";

import { useEffect, useState } from "react";
import { getBlob } from "@/lib/client/db";

const PALETTES: [string, string][] = [
  ["#3d2c1e", "#8a5a33"], ["#1f2a33", "#4d7186"], ["#33202b", "#7d4460"],
  ["#24331f", "#5d7d43"], ["#3a2418", "#a05c2c"], ["#262038", "#5c4d8a"],
  ["#402626", "#96504a"], ["#1e3330", "#47857a"], ["#38301c", "#8f7d3a"],
  ["#2b2118", "#c96f4a"],
];

function paletteFor(title: string): [string, string] {
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) >>> 0;
  return PALETTES[h % PALETTES.length];
}

export function Cover({
  title,
  author,
  coverUrl,
  coverBlobId,
  className = "",
}: {
  title: string;
  author?: string;
  coverUrl?: string;
  coverBlobId?: string;
  className?: string;
}) {
  const [blobUrl, setBlobUrl] = useState<string>();
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    let url: string | undefined;
    if (coverBlobId) {
      getBlob(coverBlobId).then((blob) => {
        if (blob) {
          url = URL.createObjectURL(blob);
          setBlobUrl(url);
        }
      });
    }
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [coverBlobId]);

  const src = blobUrl ?? (imgFailed ? undefined : coverUrl);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className={`cover-img ${className}`}
        src={src}
        alt={`Cover of ${title}`}
        loading="lazy"
        onError={() => setImgFailed(true)}
      />
    );
  }
  const [from, to] = paletteFor(title);
  return (
    <div
      className={`cover-css ${className}`}
      style={{ background: `linear-gradient(150deg, ${from}, ${to})` }}
      role="img"
      aria-label={`Cover of ${title}`}
    >
      <span className="cover-css-rule" />
      <span className="cover-css-title">{title}</span>
      {author && <span className="cover-css-author">{author}</span>}
    </div>
  );
}
