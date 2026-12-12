import { ImageResponse } from "next/og";

export const alt = "RakBaca — your reading shelf";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(140deg, #171310, #2e2115)",
          color: "#f3ead9",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ fontSize: 34, letterSpacing: 6, color: "#e07856", display: "flex" }}>
          NOVELS · MANGA · MANHWA · DONGHUA
        </div>
        <div style={{ fontSize: 130, fontWeight: 700, marginTop: 18, display: "flex" }}>
          RakBaca
        </div>
        <div style={{ fontSize: 40, marginTop: 22, color: "#b3a58d", display: "flex", maxWidth: 900 }}>
          Your shelf, your files, free public-domain classics — read in full.
        </div>
      </div>
    ),
    size,
  );
}
